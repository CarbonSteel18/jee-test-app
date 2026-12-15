/* Standalone PDF result report. Uses jsPDF loaded by index.html. */
(function (root) {
  "use strict";

  function safeNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }
  function format(value) {
    return (Math.round(safeNumber(value) * 100) / 100).toString();
  }
  function subjectOrder(name) {
    var key = String(name || "").toLowerCase();
    if (key.indexOf("physics") >= 0) return 0;
    if (key.indexOf("chem") >= 0) return 1;
    if (key.indexOf("math") >= 0) return 2;
    return 3;
  }
  function makePieData(report) {
    return [
      { label:"Correct", value:report.counts.correct, color:"#23834b" },
      { label:"Partially correct", value:report.counts.partial, color:"#e0a12b" },
      { label:"Wrong", value:report.counts.wrong, color:"#c94343" },
      { label:"Skipped", value:report.counts.unattempted, color:"#8b929d" }
    ];
  }
  function drawPie(data) {
    var canvas = document.createElement("canvas");
    canvas.width = 560;
    canvas.height = 360;
    var ctx = canvas.getContext("2d");
    var cx = 175, cy = 175, radius = 126;
    var total = data.reduce(function (sum, item) { return sum + item.value; }, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!total) {
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#d8dde5"; ctx.fill();
    } else {
      var angle = -Math.PI / 2;
      data.forEach(function (item) {
        if (!item.value) return;
        var next = angle + item.value / total * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, radius, angle, next); ctx.closePath();
        ctx.fillStyle = item.color; ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
        angle = next;
      });
    }
    ctx.font = "bold 23px Arial";
    ctx.fillStyle = "#202733";
    ctx.textAlign = "center";
    ctx.fillText(String(total), cx, cy + 8);
    ctx.font = "13px Arial";
    ctx.fillStyle = "#657080";
    ctx.fillText("Questions", cx, cy + 30);

    data.forEach(function (item, i) {
      var y = 93 + i * 53;
      ctx.fillStyle = item.color;
      ctx.fillRect(345, y - 12, 17, 17);
      ctx.fillStyle = "#26303d";
      ctx.textAlign = "left";
      ctx.font = "16px Arial";
      ctx.fillText(item.label, 372, y + 2);
      ctx.font = "bold 16px Arial";
      ctx.fillText(String(item.value), 520, y + 2);
    });
    return canvas.toDataURL("image/png");
  }
  function generate(data) {
    if (!root.jspdf || !root.jspdf.jsPDF) {
      throw new Error("The PDF generator could not be loaded. Check your internet connection and try again.");
    }
    var jsPDF = root.jspdf.jsPDF;
    var doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
    var pageW = doc.internal.pageSize.getWidth();
    var margin = 15;
    var report = data.report;
    var title = data.test && data.test.title ? data.test.title : "JEE Test";
    var counts = report.counts;
    var reviewCount = data.marked.filter(Boolean).length;
    var answeredMarked = data.marked.reduce(function (sum, marked, i) {
      return sum + (marked && data.attempted[i] ? 1 : 0);
    }, 0);
    var markedOnly = reviewCount - answeredMarked;
    var answered = counts.attempted;
    var notAnswered = counts.unattempted;
    var notVisited = data.visited.filter(function (value, i) { return !value && !data.attempted[i]; }).length;

    // Aggregate marks by scoring outcome for each subject, not by question count.
    var subjectMap = Object.create(null);
    report.questions.forEach(function (question) {
      var key = question.subject || question.section || "Other";
      if (!subjectMap[key]) subjectMap[key] = {
        subject:key, marks:0, maxMarks:0, correctMarks:0, partialMarks:0, wrongMarks:0,
        correct:0, partial:0, wrong:0, skipped:0
      };
      var row = subjectMap[key];
      row.marks += safeNumber(question.marks);
      row.maxMarks += safeNumber(question.maxMarks);
      if (question.status === "c") { row.correct++; row.correctMarks += safeNumber(question.marks); }
      else if (question.status === "p") { row.partial++; row.partialMarks += safeNumber(question.marks); }
      else if (question.status === "w") { row.wrong++; row.wrongMarks += safeNumber(question.marks); }
      else row.skipped++;
    });
    var subjects = Object.keys(subjectMap).map(function (key) { return subjectMap[key]; })
      .sort(function (a,b) { return subjectOrder(a.subject) - subjectOrder(b.subject) || a.subject.localeCompare(b.subject); });

    // Header
    doc.setFillColor(17, 36, 63);
    doc.rect(0, 0, pageW, 42, "F");
    doc.setTextColor(255,255,255);
    doc.setFont("helvetica","bold");
    doc.setFontSize(19);
    doc.text("TEST PERFORMANCE REPORT", margin, 17);
    doc.setFont("helvetica","normal");
    doc.setFontSize(10);
    doc.text(doc.splitTextToSize(title, pageW - margin * 2), margin, 26);
    doc.setTextColor(35,45,58);

    // Main score card
    doc.setFillColor(244,247,251);
    doc.roundedRect(margin, 50, pageW - margin*2, 31, 3, 3, "F");
    doc.setFont("helvetica","normal"); doc.setFontSize(9); doc.setTextColor(90,102,118);
    doc.text("OVERALL SCORE", margin + 7, 59);
    doc.setFont("helvetica","bold"); doc.setFontSize(23); doc.setTextColor(24,49,80);
    doc.text(format(report.total) + " / " + format(report.maxMarks), margin + 7, 73);
    doc.setFont("helvetica","normal"); doc.setFontSize(9); doc.setTextColor(90,102,118);
    var percentage = report.maxMarks ? (report.total / report.maxMarks * 100) : 0;
    doc.text(format(percentage) + "% of maximum marks", pageW - margin - 7, 72, { align:"right" });

    // Outcome chart and status summary
    doc.setFont("helvetica","bold"); doc.setFontSize(13); doc.setTextColor(30,42,58);
    doc.text("Question outcome", margin, 94);
    doc.addImage(drawPie(makePieData(report)), "PNG", margin, 98, 132, 85);

    var statusX = 155, statusY = 106, statusW = pageW - statusX - margin;
    var statusItems = [
      ["Correct", counts.correct, "#23834b"],
      ["Partially correct", counts.partial, "#d99a24"],
      ["Wrong", counts.wrong, "#c94343"],
      ["Skipped", counts.unattempted, "#8b929d"],
      ["Answered", answered, "#2867a5"],
      ["Not answered", notAnswered, "#8b929d"],
      ["Not visited", notVisited, "#6d7785"],
      ["Marked for review", markedOnly, "#7650a8"],
      ["Answered + marked", answeredMarked, "#7650a8"]
    ];
    doc.setFont("helvetica","normal"); doc.setFontSize(9);
    statusItems.forEach(function (item, i) {
      var y = statusY + i * 8.2;
      doc.setFillColor(item[2]); doc.circle(statusX + 2, y - 1, 1.4, "F");
      doc.setTextColor(62,72,86); doc.text(item[0], statusX + 7, y);
      doc.setFont("helvetica","bold"); doc.text(String(item[1]), pageW - margin, y, { align:"right" });
      doc.setFont("helvetica","normal");
    });

    // Subject-wise table
    var tableY = 190;
    doc.setFont("helvetica","bold"); doc.setFontSize(13); doc.setTextColor(30,42,58);
    doc.text("Subject-wise performance", margin, tableY);
    var headers = ["Subject","Marks","Correct marks","Partial marks","Wrong marks","C / P / W / S"];
    var body = subjects.map(function (s) {
      return [
        s.subject,
        format(s.marks) + " / " + format(s.maxMarks),
        format(s.correctMarks),
        format(s.partialMarks),
        format(s.wrongMarks),
        [s.correct,s.partial,s.wrong,s.skipped].join(" / ")
      ];
    });
    var totalCorrectMarks = subjects.reduce(function (sum,s){return sum+s.correctMarks;},0);
    var totalPartialMarks = subjects.reduce(function (sum,s){return sum+s.partialMarks;},0);
    var totalWrongMarks = subjects.reduce(function (sum,s){return sum+s.wrongMarks;},0);
    body.push(["TOTAL",format(report.total)+" / "+format(report.maxMarks),format(totalCorrectMarks),format(totalPartialMarks),format(totalWrongMarks),
      [counts.correct,counts.partial,counts.wrong,counts.unattempted].join(" / ")]);
    if (typeof doc.autoTable === "function") {
      doc.autoTable({
        startY:tableY + 5,
        head:[headers],
        body:body,
        theme:"grid",
        margin:{ left:margin, right:margin },
        styles:{ font:"helvetica", fontSize:7.5, cellPadding:2.3, textColor:[42,51,64], lineColor:[218,224,232], lineWidth:0.15 },
        headStyles:{ fillColor:[31,66,105], textColor:[255,255,255], fontStyle:"bold" },
        alternateRowStyles:{ fillColor:[247,249,252] },
        columnStyles:{ 0:{cellWidth:27}, 1:{cellWidth:25}, 2:{cellWidth:25}, 3:{cellWidth:25}, 4:{cellWidth:23}, 5:{cellWidth:"auto"} },
        didParseCell:function (hook) {
          if (hook.section === "body" && hook.row.index === body.length - 1) {
            hook.cell.styles.fontStyle = "bold";
            hook.cell.styles.fillColor = [232,238,246];
          }
        }
      });
    } else {
      var y = tableY + 10;
      doc.setFontSize(7);
      doc.text(headers.join(" | "), margin, y);
      body.forEach(function (row) { y += 7; doc.text(doc.splitTextToSize(row.join(" | "), pageW - margin*2), margin, y); });
    }

    // Footer and page numbering
    var pageCount = doc.internal.getNumberOfPages();
    for (var p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setFont("helvetica","normal"); doc.setFontSize(8); doc.setTextColor(125,132,143);
      doc.text("Generated by JEE Test", margin, doc.internal.pageSize.getHeight() - 8);
      doc.text("Page " + p + " of " + pageCount, pageW - margin, doc.internal.pageSize.getHeight() - 8, { align:"right" });
    }
    var filename = title.replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"").toLowerCase() || "jee-test";
    doc.save(filename + "-result-report.pdf");
  }

  root.ResultPDF = { generate:generate };
})(typeof window !== "undefined" ? window : this);

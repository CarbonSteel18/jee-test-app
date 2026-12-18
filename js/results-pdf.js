/* Standalone PDF result report. Uses jsPDF loaded by index.html. */
(function (root) {
  "use strict";

  function safeNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }
  function format(value) {
    return (Math.round(safeNumber(value) * 100) / 100).toString();
  }
  function validateReport(report) {
    if (!report || !Array.isArray(report.questions) || !Array.isArray(report.sections) ||
        !Array.isArray(report.subjects) || !report.counts) throw new Error("The scoring report is incomplete.");
    var totals = { c:0, p:0, w:0, u:0 }, marks = 0, maximum = 0, attempted = 0;
    report.questions.forEach(function (q) {
      if (!q || !Object.prototype.hasOwnProperty.call(totals, q.status)) throw new Error("A question has an unknown scoring status.");
      totals[q.status]++; marks += safeNumber(q.marks); maximum += safeNumber(q.maxMarks);
      if (q.attempted) attempted++;
    });
    if (totals.c !== report.counts.correct || totals.p !== report.counts.partial ||
        totals.w !== report.counts.wrong || totals.u !== report.counts.unattempted ||
        attempted !== report.counts.attempted || totals.c + totals.p + totals.w + totals.u !== report.questions.length ||
        Math.abs(marks - safeNumber(report.total)) > 1e-8 ||
        Math.abs(maximum - safeNumber(report.maxMarks)) > 1e-8) {
      throw new Error("Question totals do not match the overall scoring summary. The report was not generated.");
    }
    var sectionMarks = report.sections.reduce(function (sum, item) { return sum + safeNumber(item.marks); }, 0);
    var sectionMaximum = report.sections.reduce(function (sum, item) { return sum + safeNumber(item.maxMarks); }, 0);
    var subjectMarks = report.subjects.reduce(function (sum, item) { return sum + safeNumber(item.marks); }, 0);
    var subjectMaximum = report.subjects.reduce(function (sum, item) { return sum + safeNumber(item.maxMarks); }, 0);
    if (Math.abs(sectionMarks - report.total) > 1e-8 || Math.abs(subjectMarks - report.total) > 1e-8 ||
        Math.abs(sectionMaximum - report.maxMarks) > 1e-8 || Math.abs(subjectMaximum - report.maxMarks) > 1e-8) {
      throw new Error("Section or subject totals do not match the overall score. The report was not generated.");
    }
    function checkGroup(group, rows, label) {
      var byStatus = { c:0, p:0, w:0, u:0 }, byMarks = { c:0, p:0, w:0 }, groupMarks = 0, groupMaximum = 0;
      rows.forEach(function (q) {
        byStatus[q.status]++; groupMarks += safeNumber(q.marks); groupMaximum += safeNumber(q.maxMarks);
        if (q.status !== "u") byMarks[q.status] += safeNumber(q.marks);
      });
      if (byStatus.c !== group.correct || byStatus.p !== group.partial ||
          byStatus.w !== group.wrong || byStatus.u !== group.unattempted ||
          Math.abs(byMarks.c - safeNumber(group.correctMarks)) > 1e-8 ||
          Math.abs(byMarks.p - safeNumber(group.partialMarks)) > 1e-8 ||
          Math.abs(byMarks.w - safeNumber(group.wrongMarks)) > 1e-8 ||
          Math.abs(groupMarks - safeNumber(group.marks)) > 1e-8 ||
          Math.abs(groupMaximum - safeNumber(group.maxMarks)) > 1e-8) {
        throw new Error(label + " outcome counts or mark distribution do not match its question results. The report was not generated.");
      }
    }
    report.subjects.forEach(function (subject) {
      var rows = report.questions.filter(function (q) { return (q.subject || q.section || "Other") === subject.subject; });
      var subjectScore = rows.reduce(function (sum, q) { return sum + safeNumber(q.marks); }, 0);
      var subjectMaximum = rows.reduce(function (sum, q) { return sum + safeNumber(q.maxMarks); }, 0);
      if (Math.abs(subjectScore - subject.marks) > 1e-8 || Math.abs(subjectMaximum - subject.maxMarks) > 1e-8) {
        throw new Error("Subject totals do not match its question results. The report was not generated.");
      }
      checkGroup(subject, rows, "Subject");
    });
    report.sections.forEach(function (section, sectionIndex) {
      var rows = report.questions.filter(function (q) { return q.sectionIndex === sectionIndex; });
      checkGroup(section, rows, "Section");
    });
    return true;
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
    validateReport(report);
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

    // Use the scoring engine's subject aggregation so the screen and PDF share one source of truth.
    var subjects = report.subjects.map(function (subject) {
      return {
        subject:subject.subject, marks:subject.marks, maxMarks:subject.maxMarks,
        correctMarks:subject.correctMarks, partialMarks:subject.partialMarks, wrongMarks:subject.wrongMarks,
        correct:subject.correct, partial:subject.partial, wrong:subject.wrong, skipped:subject.unattempted
      };
    });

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
    var submissionText = data.submissionReason === "time-expired" ? "Submitted: Time expired" :
      data.submissionReason === "integrity-limit" ? "Submitted automatically: fifth exam departure" : "Submitted: Student submission";
    if (safeNumber(data.integrityViolations) > 0) submissionText += " · Exam departures: " + safeNumber(data.integrityViolations);
    doc.setFontSize(8); doc.text(submissionText, margin, 35);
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

    var statusX = 155, statusY = 106;
    var statusItems = [
      ["Correct", counts.correct, "#23834b"],
      ["Partially correct", counts.partial, "#d99a24"],
      ["Wrong", counts.wrong, "#c94343"],
      ["Skipped / unanswered", notAnswered, "#8b929d"],
      ["Answered", answered, "#2867a5"],
      ["Not visited*", notVisited, "#6d7785"],
      ["Marked for review only", markedOnly, "#7650a8"],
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
    doc.setFontSize(7); doc.setTextColor(105,114,126);
    doc.text("* Not visited is included in skipped / unanswered.", statusX + 7, 177);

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

  root.ResultPDF = { generate:generate, validateReport:validateReport };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ResultPDF;
})(typeof window !== "undefined" ? window : this);

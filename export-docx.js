/* =========================================================
   JAGRUTHI MELA — CLIENT-SIDE DOCX BROCHURE GENERATOR
   Generates an A4 Microsoft Word (.docx) brochure from DOM
   ========================================================= */

(function () {
  "use strict";

  const PAGE_USABLE_DXA = 9746; // A4 (11906 dxa) minus 1080 dxa left + right margins

  function cleanText(el) {
    if (!el) return "";
    const raw = typeof el === "string" ? el : el.textContent;
    return raw ? raw.replace(/\s+/g, " ").trim() : "";
  }

  function queryTexts(selector) {
    return Array.from(document.querySelectorAll(selector)).map(cleanText).filter(Boolean);
  }

  async function fetchBinary(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.arrayBuffer();
    } catch {
      return null;
    }
  }

  async function rasterizeSvgToPng(svgEl, width = 1200, height = 230) {
    if (!svgEl) return null;
    try {
      const clone = svgEl.cloneNode(true);
      clone.setAttribute("width", String(width));
      clone.setAttribute("height", String(height));
      clone.querySelectorAll("text").forEach((t) => {
        t.setAttribute("paint-order", "stroke");
        t.setAttribute("stroke", "#0d1f36");
        t.setAttribute("stroke-width", "2.8");
        t.setAttribute("stroke-linejoin", "round");
      });
      const svgMarkup = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const blobUrl = URL.createObjectURL(svgBlob);

      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = blobUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
        return pngBlob ? await pngBlob.arrayBuffer() : null;
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    } catch {
      return null;
    }
  }

  function collectBrochureContent() {
    const heroLead = cleanText(document.querySelector(".hero-lead"));
    const eventDate = cleanText(document.querySelector(".hero-meta-date .hero-meta-value"));
    const eventVenue = cleanText(document.querySelector(".hero-meta-venue .hero-meta-value"));

    const partners = Array.from(document.querySelectorAll(".mini-partner-card")).map((card) => ({
      role: cleanText(card.getAttribute("data-docx-role")) || cleanText(card.querySelector(".partner-role-pill")) || "GarvSe Partner",
      name: cleanText(card.querySelector(".mini-partner-info strong")),
      region: cleanText(card.querySelector(".partner-district")) || cleanText(card.querySelector(".mini-partner-info > span:last-child")),
      isSrc: card.classList.contains("mini-partner-card--src")
    }));

    const aboutParagraphs = queryTexts("#overview .purpose-text");
    const highlights = Array.from(document.querySelectorAll("#overview .garvse-stat")).map((el) => ({
      value: cleanText(el.querySelector("strong")),
      label: cleanText(el.querySelector("span"))
    }));
    const visionText = cleanText(document.querySelector("#overview .purpose-quote"));
    const missionText = cleanText(document.querySelector("#overview .purpose-mission-text"));

    const garvseOverview = cleanText(document.querySelector("#garvse .garvse-overview-card p"));
    const garvseKeralaParagraphs = queryTexts("#garvse .garvse-kerala-card p");
    const garvseAims = Array.from(document.querySelectorAll("#garvse .garvse-aims-list li")).map((li) => ({
      num: cleanText(li.querySelector(".aim-dot")),
      text: cleanText(li.querySelector("span:last-child"))
    }));

    const cells = Array.from(document.querySelectorAll("#ecosystem .print-cell-card")).map((card) => ({
      num: cleanText(card.querySelector(".print-cell-num")),
      title: cleanText(card.querySelector(".print-cell-head strong")),
      tag: cleanText(card.querySelector(".print-cell-head span")),
      desc: cleanText(card.querySelector("p"))
    }));

    const testimonials = Array.from(document.querySelectorAll("#impact .testimonial-card")).map((card) => ({
      quote: cleanText(card.querySelector(".testimonial-quote")),
      author: cleanText(card.querySelector(".testimonial-author strong")),
      role: cleanText(card.querySelector(".testimonial-author span"))
    }));

    const supportWays = Array.from(document.querySelectorAll("#support .support-card")).map((card) => ({
      step: cleanText(card.querySelector(".support-step")),
      title: cleanText(card.querySelector("h3")),
      desc: cleanText(card.querySelector("p"))
    }));
    const stakeholders = queryTexts("#support .stakeholder-tags span");

    const invitationTitle = cleanText(document.querySelector("#invitation .invitation-heading"));
    const invitationLead = cleanText(document.querySelector("#invitation .invitation-lead"));
    const invitationSub = cleanText(document.querySelector("#invitation .invitation-sub"));
    const invitationPillars = queryTexts("#invitation .invitation-pillars span");

    const venueName = cleanText(document.querySelector("#venue .venue-title"));
    const venueBadge = cleanText(document.querySelector("#venue .venue-top-badge"));
    const venueMetaPs = Array.from(document.querySelectorAll("#venue .venue-meta-item p")).map((p) =>
      p.textContent.replace(/\s+/g, " ").trim()
    );
    const contacts = Array.from(document.querySelectorAll("#venue .venue-poc-details")).map((poc) => ({
      name: cleanText(poc.querySelector(".poc-name")),
      role: cleanText(poc.querySelector(".poc-role")),
      links: Array.from(poc.querySelectorAll(".poc-link")).map(cleanText)
    }));
    const mapHref = document.querySelector("#venue .venue-actions a")?.getAttribute("href") || "https://share.google/PTGt1ut35DWos4rXo";

    return {
      heroLead,
      eventDate,
      eventVenue,
      partners,
      aboutParagraphs,
      highlights,
      visionText,
      missionText,
      garvseOverview,
      garvseKeralaParagraphs,
      garvseAims,
      cells,
      testimonials,
      supportWays,
      stakeholders,
      invitationTitle,
      invitationLead,
      invitationSub,
      invitationPillars,
      venueName,
      venueBadge,
      venueAddress: venueMetaPs[0] || "",
      venueTransit: venueMetaPs[1] || "",
      contacts,
      mapHref
    };
  }

  function makeBorders(color = "CBD8E6", size = 6) {
    const { BorderStyle } = window.docx;
    const edge = { style: BorderStyle.SINGLE, size, color };
    return { top: edge, bottom: edge, left: edge, right: edge };
  }

  function makeCellMargins(top = 100, bottom = 100, left = 140, right = 140) {
    return { top, bottom, left, right };
  }

  function makeSectionEyebrow(text) {
    const { Paragraph, TextRun } = window.docx;
    return new Paragraph({
      spacing: { before: 240, after: 40 },
      keepNext: true,
      children: [
        new TextRun({
          text: text.toUpperCase(),
          bold: true,
          size: 18,
          color: "1D6FE6",
          font: "Calibri"
        })
      ]
    });
  }

  function makeSectionHeading(text) {
    const { Paragraph, TextRun, BorderStyle } = window.docx;
    return new Paragraph({
      spacing: { before: 0, after: 140 },
      keepNext: true,
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 10, color: "0E2644", space: 4 }
      },
      children: [
        new TextRun({
          text,
          bold: true,
          size: 32,
          color: "0E2644",
          font: "Calibri"
        })
      ]
    });
  }

  function makeBodyParagraph(text, spacingAfter = 110) {
    const { Paragraph, TextRun } = window.docx;
    return new Paragraph({
      spacing: { after: spacingAfter, line: 276 },
      children: [
        new TextRun({
          text,
          size: 21,
          color: "1E334D",
          font: "Calibri"
        })
      ]
    });
  }

  async function generateDocxBlob() {
    if (!window.docx) {
      throw new Error("DOCX library is still loading. Please try again in a moment.");
    }

    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      ImageRun,
      Table,
      TableRow,
      TableCell,
      WidthType,
      ShadingType,
      AlignmentType,
      Header,
      Footer,
      ExternalHyperlink,
      TableLayoutType,
      VerticalAlign
    } = window.docx;

    const data = collectBrochureContent();
    const [enableLogoBuf, umbrellaPngBuf] = await Promise.all([
      fetchBinary("./assets/logos/enable.png"),
      rasterizeSvgToPng(document.querySelector("#ecosystem .print-umbrella-2d-svg"))
    ]);

    const docChildren = [];

    // Cover / Header Banner
    if (enableLogoBuf) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 100 },
          children: [
            new ImageRun({
              type: "png",
              data: enableLogoBuf,
              transformation: { width: 152, height: 68 },
              altText: {
                title: "EnAble India Logo",
                description: "EnAble India — 25 Years, Celebration of Human Spirit",
                name: "enable-india-logo"
              }
            })
          ]
        })
      );
    }

    docChildren.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: "JAGRUTHI MELA",
            bold: true,
            size: 52,
            color: "0E2644",
            font: "Calibri"
          })
        ]
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: "Kerala Mass Sensitisation & Inclusion Convergence • Organised by EnAble India",
            bold: true,
            size: 22,
            color: "1D6FE6",
            font: "Calibri"
          })
        ]
      }),
      makeBodyParagraph(data.heroLead, 160)
    );

    // Event Date & Venue Highlight Table
    docChildren.push(
      new Table({
        width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [3400, PAGE_USABLE_DXA - 3400],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 3400, type: WidthType.DXA },
                borders: makeBorders("1D6FE6", 8),
                shading: { type: ShadingType.CLEAR, fill: "EFF5FF" },
                margins: makeCellMargins(120, 120, 160, 160),
                children: [
                  new Paragraph({
                    spacing: { after: 30 },
                    children: [new TextRun({ text: "EVENT DATE", bold: true, size: 17, color: "1453B5", font: "Calibri" })]
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: data.eventDate, bold: true, size: 22, color: "0E2644", font: "Calibri" })]
                  })
                ]
              }),
              new TableCell({
                width: { size: PAGE_USABLE_DXA - 3400, type: WidthType.DXA },
                borders: makeBorders("0C8B60", 8),
                shading: { type: ShadingType.CLEAR, fill: "EDF9F4" },
                margins: makeCellMargins(120, 120, 160, 160),
                children: [
                  new Paragraph({
                    spacing: { after: 30 },
                    children: [new TextRun({ text: "VENUE", bold: true, size: 17, color: "0C8B60", font: "Calibri" })]
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: data.eventVenue, bold: true, size: 22, color: "0E2644", font: "Calibri" })]
                  })
                ]
              })
            ]
          })
        ]
      })
    );

    // GarvSe Partners & State Resource Centre Table
    if (data.partners.length) {
      docChildren.push(
        makeSectionEyebrow("Kerala Network & State Resource Centre"),
        makeSectionHeading("GarvSe Partners & State Resource Centre"),
        new Table({
          width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [3400, 3446, 2900],
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                new TableCell({
                  width: { size: 3400, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(90, 90, 140, 140),
                  children: [new Paragraph({ children: [new TextRun({ text: "Organisation", bold: true, size: 20, color: "FFFFFF", font: "Calibri" })] })]
                }),
                new TableCell({
                  width: { size: 3446, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(90, 90, 140, 140),
                  children: [new Paragraph({ children: [new TextRun({ text: "Role", bold: true, size: 20, color: "FFFFFF", font: "Calibri" })] })]
                }),
                new TableCell({
                  width: { size: 2900, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(90, 90, 140, 140),
                  children: [new Paragraph({ children: [new TextRun({ text: "District Coverage", bold: true, size: 20, color: "FFFFFF", font: "Calibri" })] })]
                })
              ]
            }),
            ...data.partners.map((partner, idx) => {
              const rowFill = partner.isSrc ? "EEF9F4" : idx % 2 === 0 ? "FFFFFF" : "F6F9FE";
              return new TableRow({
                children: [
                  new TableCell({
                    width: { size: 3400, type: WidthType.DXA },
                    borders: makeBorders(),
                    shading: { type: ShadingType.CLEAR, fill: rowFill },
                    margins: makeCellMargins(85, 85, 140, 140),
                    children: [new Paragraph({ children: [new TextRun({ text: partner.name, bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
                  }),
                  new TableCell({
                    width: { size: 3446, type: WidthType.DXA },
                    borders: makeBorders(),
                    shading: { type: ShadingType.CLEAR, fill: rowFill },
                    margins: makeCellMargins(85, 85, 140, 140),
                    children: [new Paragraph({ children: [new TextRun({ text: partner.role, bold: partner.isSrc, size: 19, color: partner.isSrc ? "095E43" : "293E59", font: "Calibri" })] })]
                  }),
                  new TableCell({
                    width: { size: 2900, type: WidthType.DXA },
                    borders: makeBorders(),
                    shading: { type: ShadingType.CLEAR, fill: rowFill },
                    margins: makeCellMargins(85, 85, 140, 140),
                    children: [new Paragraph({ children: [new TextRun({ text: partner.region, size: 20, color: "293E59", font: "Calibri" })] })]
                  })
                ]
              });
            })
          ]
        })
      );
    }

    // Section 2: About Us — EnAble India
    docChildren.push(makeSectionEyebrow("EnAble India • Est. 1999"), makeSectionHeading("About Us"));
    data.aboutParagraphs.forEach((p) => docChildren.push(makeBodyParagraph(p, 100)));

    if (data.highlights.length) {
      const colW = Math.floor(PAGE_USABLE_DXA / data.highlights.length);
      docChildren.push(
        new Table({
          width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: data.highlights.map(() => colW),
          rows: [
            new TableRow({
              children: data.highlights.map(
                (stat) =>
                  new TableCell({
                    width: { size: colW, type: WidthType.DXA },
                    borders: makeBorders("CBD8E6", 6),
                    shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
                    margins: makeCellMargins(90, 90, 110, 110),
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 30 },
                        children: [new TextRun({ text: stat.value, bold: true, size: 24, color: "1453B5", font: "Calibri" })]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: stat.label, size: 17, color: "293E59", font: "Calibri" })]
                      })
                    ]
                  })
              )
            })
          ]
        })
      );
    }

    docChildren.push(
      new Paragraph({ spacing: { after: 100 } }),
      new Table({
        width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [PAGE_USABLE_DXA],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
                borders: makeBorders("1453B5", 8),
                shading: { type: ShadingType.CLEAR, fill: "F2F7FF" },
                margins: makeCellMargins(130, 130, 180, 180),
                children: [
                  new Paragraph({
                    spacing: { after: 40 },
                    children: [new TextRun({ text: "OUR VISION", bold: true, size: 18, color: "B25204", font: "Calibri" })]
                  }),
                  new Paragraph({
                    spacing: { after: 110 },
                    children: [new TextRun({ text: data.visionText, bold: true, size: 24, color: "0E2644", font: "Calibri" })]
                  }),
                  new Paragraph({
                    spacing: { after: 40 },
                    children: [new TextRun({ text: "OUR MISSION", bold: true, size: 18, color: "0C8B60", font: "Calibri" })]
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: data.missionText, size: 21, color: "1E334D", font: "Calibri" })]
                  })
                ]
              })
            ]
          })
        ]
      })
    );

    // Section 3: About GarvSe Programme
    docChildren.push(
      makeSectionEyebrow("Rural Livelihood Mission • Est. 2018"),
      makeSectionHeading("About GarvSe Programme"),
      makeBodyParagraph(data.garvseOverview, 110)
    );

    docChildren.push(
      new Paragraph({
        spacing: { before: 100, after: 60 },
        keepNext: true,
        children: [new TextRun({ text: "GarvSe Programme in Kerala (Kerala Network • 8 Districts)", bold: true, size: 24, color: "0E2644", font: "Calibri" })]
      })
    );
    data.garvseKeralaParagraphs.forEach((p) => docChildren.push(makeBodyParagraph(p, 95)));

    docChildren.push(
      new Paragraph({
        spacing: { before: 100, after: 70 },
        keepNext: true,
        children: [new TextRun({ text: "Through This Initiative, We Aim To:", bold: true, size: 23, color: "0C8B60", font: "Calibri" })]
      })
    );
    data.garvseAims.forEach((aim) => {
      docChildren.push(
        new Paragraph({
          spacing: { after: 80, line: 268 },
          indent: { left: 260 },
          children: [
            new TextRun({ text: `${aim.num}. `, bold: true, size: 21, color: "0C8B60", font: "Calibri" }),
            new TextRun({ text: aim.text, size: 21, color: "1E334D", font: "Calibri" })
          ]
        })
      );
    });

    // Section 4: 11 Service Cells Under One Umbrella
    docChildren.push(
      makeSectionEyebrow("One Umbrella • 11 Convergence Cells"),
      makeSectionHeading("Connecting Service Providers & Service Receivers")
    );

    if (umbrellaPngBuf) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          children: [
            new ImageRun({
              type: "png",
              data: umbrellaPngBuf,
              transformation: { width: 580, height: 111 },
              altText: {
                title: "2D 11-Cell Umbrella",
                description: "One umbrella diagram showing 11 service cells",
                name: "umbrella-2d"
              }
            })
          ]
        })
      );
    }

    if (data.cells.length) {
      docChildren.push(
        new Table({
          width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [780, 2920, PAGE_USABLE_DXA - 3700],
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                new TableCell({
                  width: { size: 780, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(85, 85, 100, 100),
                  children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "No.", bold: true, size: 19, color: "FFFFFF", font: "Calibri" })] })]
                }),
                new TableCell({
                  width: { size: 2920, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(85, 85, 120, 120),
                  children: [new Paragraph({ children: [new TextRun({ text: "Service Cell & Focus", bold: true, size: 19, color: "FFFFFF", font: "Calibri" })] })]
                }),
                new TableCell({
                  width: { size: PAGE_USABLE_DXA - 3700, type: WidthType.DXA },
                  borders: makeBorders("0E2644", 6),
                  shading: { type: ShadingType.CLEAR, fill: "0E2644" },
                  margins: makeCellMargins(85, 85, 120, 120),
                  children: [new Paragraph({ children: [new TextRun({ text: "Scope Across PwD Life Cycle", bold: true, size: 19, color: "FFFFFF", font: "Calibri" })] })]
                })
              ]
            }),
            ...data.cells.map(
              (cell, idx) =>
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: 780, type: WidthType.DXA },
                      verticalAlign: VerticalAlign.CENTER,
                      borders: makeBorders(),
                      shading: { type: ShadingType.CLEAR, fill: idx % 2 === 0 ? "FFFFFF" : "F6F9FE" },
                      margins: makeCellMargins(80, 80, 80, 80),
                      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: cell.num, bold: true, size: 20, color: "1453B5", font: "Calibri" })] })]
                    }),
                    new TableCell({
                      width: { size: 2920, type: WidthType.DXA },
                      borders: makeBorders(),
                      shading: { type: ShadingType.CLEAR, fill: idx % 2 === 0 ? "FFFFFF" : "F6F9FE" },
                      margins: makeCellMargins(80, 80, 120, 120),
                      children: [
                        new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: cell.title, bold: true, size: 20, color: "0E2644", font: "Calibri" })] }),
                        new Paragraph({ children: [new TextRun({ text: cell.tag, size: 17, color: "4C627D", font: "Calibri" })] })
                      ]
                    }),
                    new TableCell({
                      width: { size: PAGE_USABLE_DXA - 3700, type: WidthType.DXA },
                      borders: makeBorders(),
                      shading: { type: ShadingType.CLEAR, fill: idx % 2 === 0 ? "FFFFFF" : "F6F9FE" },
                      margins: makeCellMargins(80, 80, 120, 120),
                      children: [new Paragraph({ children: [new TextRun({ text: cell.desc, size: 19, color: "1E334D", font: "Calibri" })] })]
                    })
                  ]
                })
            )
          ]
        })
      );
    }

    // Section 5: Voices of Impact
    docChildren.push(
      makeSectionEyebrow("Voices From Past Jagruthi Mela Editions"),
      makeSectionHeading("Measurable Impact in the Community")
    );
    data.testimonials.forEach((t) => {
      docChildren.push(
        new Table({
          width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [PAGE_USABLE_DXA],
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
                  borders: makeBorders("CBD8E6", 6),
                  shading: { type: ShadingType.CLEAR, fill: "F8FBFF" },
                  margins: makeCellMargins(100, 100, 150, 150),
                  children: [
                    new Paragraph({
                      spacing: { after: 60, line: 268 },
                      children: [new TextRun({ text: `“${t.quote}”`, italics: true, size: 20, color: "1E334D", font: "Calibri" })]
                    }),
                    new Paragraph({
                      children: [
                        new TextRun({ text: `${t.author} — `, bold: true, size: 19, color: "0E2644", font: "Calibri" }),
                        new TextRun({ text: t.role, size: 19, color: "4C627D", font: "Calibri" })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        new Paragraph({ spacing: { after: 80 } })
      );
    });

    // Section 6: Partnership & Support Invitation
    docChildren.push(
      makeSectionEyebrow("Partnership & Support Invitation"),
      makeSectionHeading("Join Hands With EnAble India")
    );
    data.supportWays.forEach((way) => {
      docChildren.push(
        new Paragraph({
          spacing: { after: 85, line: 268 },
          indent: { left: 220 },
          children: [
            new TextRun({ text: `${way.step}. ${way.title}: `, bold: true, size: 21, color: "0E2644", font: "Calibri" }),
            new TextRun({ text: way.desc, size: 21, color: "1E334D", font: "Calibri" })
          ]
        })
      );
    });
    if (data.stakeholders.length) {
      docChildren.push(
        new Paragraph({
          spacing: { before: 80, after: 140 },
          children: [
            new TextRun({ text: "Converging Ecosystem Stakeholders: ", bold: true, size: 20, color: "1453B5", font: "Calibri" }),
            new TextRun({ text: data.stakeholders.join(" • "), size: 20, color: "0E2644", font: "Calibri" })
          ]
        })
      );
    }

    // Section 7: Open Invitation
    docChildren.push(
      makeSectionEyebrow("Open Invitation • Come Together for Inclusion"),
      makeSectionHeading(data.invitationTitle || "Join Us & Make Jagruthi Mela a Grand Success"),
      makeBodyParagraph(data.invitationLead, 90),
      makeBodyParagraph(data.invitationSub, 90)
    );
    if (data.invitationPillars.length) {
      docChildren.push(
        new Paragraph({
          spacing: { after: 140 },
          children: [
            new TextRun({ text: "Invited Participants: ", bold: true, size: 20, color: "0C8B60", font: "Calibri" }),
            new TextRun({ text: data.invitationPillars.join(" | "), size: 20, color: "0E2644", font: "Calibri" })
          ]
        })
      );
    }

    // Section 8: Event Venue & Points of Contact
    docChildren.push(
      makeSectionEyebrow(data.venueBadge || "23 January 2027 • Saturday • Ernakulam, Kerala"),
      makeSectionHeading("Event Venue & Points of Contact")
    );

    const pocRows = [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Venue", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: data.venueName, bold: true, size: 21, color: "0E2644", font: "Calibri" })] })]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Date & Day", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: data.eventDate, bold: true, size: 20, color: "1453B5", font: "Calibri" })] })]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Address", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: data.venueAddress, size: 20, color: "1E334D", font: "Calibri" })] })]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Accessibility & Transit", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: data.venueTransit, size: 20, color: "1E334D", font: "Calibri" })] })]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Google Maps Link", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: [
              new Paragraph({
                children: [
                  new ExternalHyperlink({
                    link: data.mapHref,
                    children: [new TextRun({ text: data.mapHref, size: 20, color: "1D6FE6", underline: {}, font: "Calibri" })]
                  })
                ]
              })
            ]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 2800, type: WidthType.DXA },
            borders: makeBorders(),
            shading: { type: ShadingType.CLEAR, fill: "F5F8FC" },
            margins: makeCellMargins(90, 90, 140, 140),
            children: [new Paragraph({ children: [new TextRun({ text: "Points of Contact", bold: true, size: 20, color: "0E2644", font: "Calibri" })] })]
          }),
          new TableCell({
            width: { size: PAGE_USABLE_DXA - 2800, type: WidthType.DXA },
            borders: makeBorders(),
            margins: makeCellMargins(90, 90, 140, 140),
            children: data.contacts.map(
              (poc, idx) =>
                new Paragraph({
                  spacing: { after: idx === data.contacts.length - 1 ? 0 : 80 },
                  children: [
                    new TextRun({ text: `${poc.name}`, bold: true, size: 20, color: "0E2644", font: "Calibri" }),
                    new TextRun({ text: ` — ${poc.role}`, size: 20, color: "4C627D", font: "Calibri" }),
                    new TextRun({ text: poc.links.join("  |  "), break: 1, size: 19, color: "1453B5", font: "Calibri" })
                  ]
                })
            )
          })
        ]
      })
    ];

    docChildren.push(
      new Table({
        width: { size: PAGE_USABLE_DXA, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [2800, PAGE_USABLE_DXA - 2800],
        rows: pocRows
      })
    );

    const doc = new Document({
      title: "Jagruthi Mela Brochure — EnAble India",
      description: "Kerala Mass Sensitisation & Inclusion Convergence Brochure",
      creator: "EnAble India",
      sections: [
        {
          properties: {
            page: {
              size: { width: 11906, height: 16838 }, // A4 Portrait
              margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 }
            }
          },
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `Jagruthi Mela • ${data.eventDate} • EnAble India`,
                      size: 16,
                      color: "64748B",
                      font: "Calibri"
                    })
                  ]
                })
              ]
            })
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: "Jagruthi Mela — Organised by EnAble India across the GarvSe Kerala Network",
                      size: 16,
                      color: "64748B",
                      font: "Calibri"
                    })
                  ]
                })
              ]
            })
          },
          children: docChildren
        }
      ]
    });

    return await Packer.toBlob(doc);
  }

  async function downloadBrochureDocx(triggerBtn) {
    const labelSpan = triggerBtn?.querySelector("span");
    const originalText = labelSpan ? labelSpan.textContent : triggerBtn?.textContent;
    if (triggerBtn) {
      triggerBtn.classList.add("is-busy");
      triggerBtn.disabled = true;
      if (labelSpan) labelSpan.textContent = "Preparing…";
      else triggerBtn.textContent = "Preparing Word (.docx)…";
    }

    try {
      const blob = await generateDocxBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Jagruthi-Mela-Brochure.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      console.error("Failed to generate DOCX brochure:", err);
      window.alert("Unable to generate the Word (.docx) brochure right now. Please try again.");
    } finally {
      if (triggerBtn) {
        triggerBtn.classList.remove("is-busy");
        triggerBtn.disabled = false;
        if (labelSpan) labelSpan.textContent = originalText;
        else triggerBtn.textContent = originalText;
      }
    }
  }

  function wireDocxButtons() {
    ["downloadDocxBtn", "mobileDocxBtn", "invitationDocxBtn", "footerDocxBtn"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", () => downloadBrochureDocx(btn));
      }
    });
  }

  window.JagruthiDocx = {
    generateDocxBlob,
    downloadBrochureDocx
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireDocxButtons);
  } else {
    wireDocxButtons();
  }
})();

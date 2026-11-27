import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable, KeepTogether
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#6B5C4F"))
        
        # Running Header (pages 2+)
        if self._pageNumber > 1:
            self.drawString(54, 750, "EdgeCloud-NSGA2 — Research & Technical Report")
            self.setStrokeColor(colors.HexColor("#E8DFD4"))
            self.setLineWidth(0.5)
            self.line(54, 742, 612 - 54, 742)
        
        # Running Footer
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(612 - 54, 36, page_str)
        self.drawString(54, 36, "EdgeCloud-NSGA2 Platform © 2026 — Pure-Java Multi-Objective Optimization")
        self.setStrokeColor(colors.HexColor("#E8DFD4"))
        self.setLineWidth(0.5)
        self.line(54, 48, 612 - 54, 48)
        
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )

    styles = getSampleStyleSheet()

    # Custom styles
    primary_color = colors.HexColor("#8B5E3C")
    secondary_color = colors.HexColor("#3D2C1F")
    accent_color = colors.HexColor("#6B8E5A")
    bg_light = colors.HexColor("#FAF6F0")
    border_color = colors.HexColor("#E8DFD4")

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=24,
        leading=28,
        textColor=secondary_color,
        spaceAfter=6
    )

    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=12,
        leading=16,
        textColor=primary_color,
        spaceAfter=15
    )

    h1_style = ParagraphStyle(
        'H1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=secondary_color,
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'H2',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=primary_color,
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#2C221E"),
        spaceAfter=6
    )

    bullet_style = ParagraphStyle(
        'Bullet',
        parent=body_style,
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=3
    )

    code_style = ParagraphStyle(
        'CodeBlock',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#3D2C1F"),
        backColor=bg_light,
        borderColor=border_color,
        borderWidth=0.5,
        borderPadding=6,
        spaceBefore=4,
        spaceAfter=6
    )

    story = []

    # Title Banner
    story.append(Paragraph("EdgeCloud-NSGA2 Platform", title_style))
    story.append(Paragraph("Full-Stack Research Platform for Multi-Objective Resource Allocation", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=primary_color, spaceAfter=12))

    # Executive Summary
    story.append(Paragraph("Executive Summary", h1_style))
    story.append(Paragraph(
        "<b>EdgeCloud-NSGA2</b> is an advanced full-stack research application engineered for multi-objective "
        "task scheduling in heterogeneous Edge-Cloud computing environments. Leveraging a pure-Java implementation "
        "of Deb's <b>NSGA-II (Non-dominated Sorting Genetic Algorithm II)</b>, the platform concurrently optimizes four "
        "conflicting performance metrics: total network latency, data/compute energy consumption, monetary cost, "
        "and server resource utilization.", body_style
    ))
    story.append(Spacer(1, 6))

    # Architectural Overview Table
    story.append(Paragraph("1. Technology Architecture", h1_style))
    arch_data = [
        [Paragraph("<b>Layer</b>", body_style), Paragraph("<b>Technologies</b>", body_style), Paragraph("<b>Port / Details</b>", body_style)],
        [Paragraph("<b>Frontend</b>", body_style), Paragraph("React 18, Vite 8, TailwindCSS 4, Recharts, Lucide Icons", body_style), Paragraph("Port 3000 (proxies /api)", body_style)],
        [Paragraph("<b>Backend</b>", body_style), Paragraph("Spring Boot 3.2.5, Java 17, Lombok, Pure Java NSGA-II Engine", body_style), Paragraph("Port 8080 REST API", body_style)],
        [Paragraph("<b>Database</b>", body_style), Paragraph("MongoDB 7.0 (Local / Atlas), Spring Data MongoDB", body_style), Paragraph("Port 27017 (edgecloud_db)", body_style)]
    ]
    arch_table = Table(arch_data, colWidths=[1.1*inch, 3.7*inch, 2.2*inch])
    arch_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#F5EFE6")),
        ('TEXTCOLOR', (0,0), (-1,0), primary_color),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(arch_table)
    story.append(Spacer(1, 10))

    # Optimization Objectives Table
    story.append(Paragraph("2. Mathematical Formulation of the 4 Objectives", h1_style))
    story.append(Paragraph(
        "Each allocation solution maps $N$ IoT tasks to $M$ heterogeneous servers. Objectives are evaluated as follows:", body_style
    ))

    obj_data = [
        [Paragraph("<b>Objective</b>", body_style), Paragraph("<b>Goal</b>", body_style), Paragraph("<b>Mathematical Formula / Description</b>", body_style)],
        [
            Paragraph("<b>Total Latency</b>", body_style),
            Paragraph("Minimize", body_style),
            Paragraph("L_trans = (taskSize * 8 / bandwidth) * 1000ms + L_exec = (cpuReq / serverCpu) * 100ms + 25ms WAN penalty (Cloud) + Deadline Violation Penalty", body_style)
        ],
        [
            Paragraph("<b>Total Energy</b>", body_style),
            Paragraph("Minimize", body_style),
            Paragraph("E_trans = TransPower * TransTime + E_exec = ProcessingPower * ExecTime (Edge trans power = 1.5W, Cloud = 5.0W)", body_style)
        ],
        [
            Paragraph("<b>Total Cost</b>", body_style),
            Paragraph("Minimize", body_style),
            Paragraph("Compute Cost = unitCost * ExecTime(hrs) + Storage Cost = 0.001 * storageReq (Edge unit cost = $0)", body_style)
        ],
        [
            Paragraph("<b>Resource Utilization</b>", body_style),
            Paragraph("Maximize", body_style),
            Paragraph("U_avg = Average (CPU_util + RAM_util + Storage_util) across active servers. Capacity overload penalties applied if load > 100%", body_style)
        ]
    ]
    obj_table = Table(obj_data, colWidths=[1.3*inch, 0.9*inch, 4.8*inch])
    obj_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#F5EFE6")),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(obj_table)
    story.append(Spacer(1, 10))

    # Pure Java NSGA-II Engine Architecture
    story.append(Paragraph("3. NSGA-II Engine Algorithmic Flow", h1_style))
    story.append(Paragraph("The optimization engine implements classic NSGA-II operators:", body_style))
    story.append(Paragraph("• <b>Chromosome Encoding:</b> Integer vector <code>genes[taskIndex] = serverIndex</code>.", bullet_style))
    story.append(Paragraph("• <b>Fast Non-Dominated Sorting:</b> Assigns Pareto ranks (Rank 1 is non-dominated across all 4 objectives).", bullet_style))
    story.append(Paragraph("• <b>Crowding Distance Sorting:</b> Preserves population diversity across 4D objective space.", bullet_style))
    story.append(Paragraph("• <b>Binary Tournament Selection:</b> Selects parents prioritizing lower Pareto rank, then higher crowding distance.", bullet_style))
    story.append(Paragraph("• <b>Elitist Generational Loop:</b> Merges parents P_t and offspring Q_t, retaining top PopSize solutions.", bullet_style))
    story.append(Paragraph("• <b>4D Knee Point Selector:</b> Extracts single balanced compromise solution via minimum normalized Euclidean distance to ideal point (0, 0, 0, 0).", bullet_style))
    story.append(Spacer(1, 10))

    # Baseline Schedulers & Quality Metrics
    story.append(Paragraph("4. Benchmark Schedulers & Metrics", h1_style))
    bench_data = [
        [Paragraph("<b>Algorithm / Metric</b>", body_style), Paragraph("<b>Strategy / Calculation</b>", body_style)],
        [Paragraph("<b>Random Allocation</b>", body_style), Paragraph("Uniformly assigns each task to a random server node.", body_style)],
        [Paragraph("<b>Round Robin</b>", body_style), Paragraph("Assigns tasks in cyclical order (0, 1, 2... M-1) across servers.", body_style)],
        [Paragraph("<b>Weighted Sum GA</b>", body_style), Paragraph("Reduces multi-objective to scalar Score = W_L * Latency + W_E * Energy + W_C * Cost using standard GA.", body_style)],
        [Paragraph("<b>Hypervolume (HV) ↑</b>", body_style), Paragraph("Measures volume of objective space dominated by Pareto front relative to global upper-bound reference point.", body_style)],
        [Paragraph("<b>Spacing Metric (SP) ↓</b>", body_style), Paragraph("Measures uniformity of solution distribution along Pareto front.", body_style)]
    ]
    bench_table = Table(bench_data, colWidths=[1.8*inch, 5.2*inch])
    bench_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#F5EFE6")),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(bench_table)
    story.append(Spacer(1, 10))

    # Verification & Bug Fixes Audit Table
    story.append(Paragraph("5. Codebase Bug Audit & Empirical Verification", h1_style))
    audit_data = [
        [Paragraph("<b>Component</b>", body_style), Paragraph("<b>Issue Identified</b>", body_style), Paragraph("<b>Resolution & Status</b>", body_style)],
        [Paragraph("<b>Chromosome</b>", body_style), Paragraph("dominates() checked 3 objectives, ignoring Resource Utilization", body_style), Paragraph("Fixed: Fully integrated 4D Pareto sorting. Verified via ChromosomeTest.", body_style)],
        [Paragraph("<b>CrossoverOperator</b>", body_style), Paragraph("random.nextInt(0) crash when task count = 1", body_style), Paragraph("Fixed: Added n <= 1 guard. Verified via CrossoverOperatorTest.", body_style)],
        [Paragraph("<b>NonDominatedSorter</b>", body_style), Paragraph("O(N^3) search overhead via population.indexOf(p)", body_style), Paragraph("Fixed: Re-indexed front tracking. Verified via NSGA2OptimizerTest.", body_style)],
        [Paragraph("<b>EvaluationService</b>", body_style), Paragraph("HV reference point computed only from NSGA-II causing N/A for baselines", body_style), Paragraph("Fixed: Computed global max ref point across all 4 algorithms. All baselines show valid HV.", body_style)],
        [Paragraph("<b>FitnessEvaluator</b>", body_style), Paragraph("Artificial * 10.0 multiplier on server CPU in cpuUtil", body_style), Paragraph("Fixed: Normalized cpuUtil to actual compute capacity. Verified via FitnessEvaluatorTest.", body_style)],
        [Paragraph("<b>TaskService CSV</b>", body_style), Paragraph("Uncaught NumberFormatException on malformed CSV rows", body_style), Paragraph("Fixed: Per-line try-catch block added for safe dataset parsing.", body_style)]
    ]
    audit_table = Table(audit_data, colWidths=[1.4*inch, 2.8*inch, 2.8*inch])
    audit_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#F5EFE6")),
        ('GRID', (0,0), (-1,-1), 0.5, border_color),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(audit_table)
    story.append(Spacer(1, 10))

    # User Guide & Deployment
    story.append(Paragraph("6. Deployment & Operations Manual", h1_style))
    story.append(Paragraph("<b>Step 1: Start MongoDB Service</b>", h2_style))
    story.append(Paragraph("Ensure MongoDB is listening on <code>localhost:27017</code> or start via Docker: <code>docker run -d -p 27017:27017 mongo</code>", body_style))
    
    story.append(Paragraph("<b>Step 2: Start Spring Boot Backend</b>", h2_style))
    story.append(Paragraph("<code>cd backend</code><br/><code>& \"C:\\Users\\rajuc\\maven\\apache-maven-3.9.6\\bin\\mvn.cmd\" spring-boot:run</code><br/><i>Runs at http://localhost:8080</i>", code_style))

    story.append(Paragraph("<b>Step 3: Start React Frontend</b>", h2_style))
    story.append(Paragraph("<code>cd frontend</code><br/><code>npm run dev</code><br/><i>Runs at http://localhost:3000</i>", code_style))

    # Build PDF
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF generated successfully: {filename}")

if __name__ == '__main__':
    out_path = r"c:\Users\rajuc\Downloads\rop-main\rop-main\EdgeCloud_NSGA2_Technical_Report.pdf"
    build_pdf(out_path)

const API_URL = "http://127.0.0.1:5001";
let latestSensorFilename = null;
const selectedFiles = {
    sensor: null,
    image: null,
    audio: null,
    document: null
};
const fileStatus = document.getElementById("file-status");
const uploadButton = document.getElementById("upload-btn");
const chartContainer = document.getElementById("sensor-chart");
async function checkBackend() {
    try {
        const response = await fetch(`${API_URL}/api/health`);
        if (!response.ok) throw new Error("Backend unavailable");
        const data = await response.json();
        console.log("BLACKBOX AI connected:", data);
    } catch (error) {
        fileStatus.textContent =
            "Backend not connected. Start the Flask server.";
    }
}
const fileInputs = document.querySelectorAll(
    'input[type="file"][data-type]'
);
fileInputs.forEach((input) => {
    input.addEventListener("change", () => {
        const type = input.dataset.type;
        selectedFiles[type] = input.files[0] || null;
        updateFileStatus();
    });
});
function updateFileStatus() {
    const files = Object.values(selectedFiles).filter(Boolean);
    if (!files.length) {
        fileStatus.textContent = "No files selected.";
        return;
    }
    const size = files.reduce((sum, file) => sum + file.size, 0);
    const names = files.map(file => file.name).join(", ");
    fileStatus.textContent =
        `${files.length} file(s) selected (${(size / 1048576).toFixed(2)} MB): ${names}`;
}
async function analyzeSensor(filename) {
    fileStatus.textContent = "Evidence uploaded. AI analysis running...";
    const response = await fetch(`${API_URL}/api/analyze/sensor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename })
    });
    const result = await response.json();
    if (!response.ok || result.status !== "success") {
        throw new Error(result.error || "Sensor analysis failed");
    }
    renderSensorAnalysis(result);
    await analyzeRootCause(filename);
    return result;
}
async function analyzeRootCause(filename) {
    const panel = document.querySelector(".root-cause-panel");
    if (!panel) return;
    panel.innerHTML = "<h3>Root Cause Analysis Running...</h3>";
    try {
        const response = await fetch(`${API_URL}/api/analyze/root-cause`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filename })
        });
        const result = await response.json();
        if (!response.ok || result.status !== "success") {
            throw new Error(result.error || "Root Cause Analysis failed");
        }
        const escapeHTML = value =>
            String(value ?? "").replace(/[&<>"']/g, char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[char]);
        const findings = Array.isArray(result.findings)
            ? result.findings : [];
        panel.innerHTML = `
            <div class="root-cause-icon">⌕</div>
            <h3>Root Cause Investigation Results</h3>
            <p>AI-assisted diagnostic findings from industrial sensor anomalies.</p>
            <div style="display:flex;gap:18px;flex-wrap:wrap;margin:20px 0;">
                <div style="background:#142b3c;padding:18px;border-radius:10px;">
                    <small style="color:#a9bac8;">ANOMALIES EXAMINED</small>
                    <h2 style="color:white;">${Number(result.anomalies_examined)}</h2>
                </div>
                <div style="background:#142b3c;padding:18px;border-radius:10px;">
                    <small style="color:#a9bac8;">POSSIBLE CAUSES</small>
                    <h2 style="color:white;">${Number(result.possible_causes_found)}</h2>
                </div>
            </div>
            ${findings.length ? findings.map(item => `
                <div style="background:#142b3c;border:1px solid #29475a;border-radius:10px;padding:18px;margin:12px 0;">
                    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                        <h3 style="color:#eaf2f8;margin:0;">${escapeHTML(item.sensor)}</h3>
                        <span style="color:#ffb36b;font-weight:bold;">${escapeHTML(item.severity)} Severity</span>
                    </div>
                    <p style="color:#a9bac8;">Reading: ${escapeHTML(item.reading)} | Row: ${escapeHTML(item.row)}</p>
                    <p style="color:white;"><strong>Possible Cause:</strong> ${escapeHTML(item.possible_cause)}</p>
                    <p style="color:#a9bac8;"><strong>Recommendation:</strong> ${escapeHTML(item.recommendation)}</p>
                </div>
            `).join("") : "<p>No rule-based causes identified in the examined anomalies.</p>"}
            <p style="color:#a9bac8;font-size:12px;margin-top:18px;">
                ${escapeHTML(result.disclaimer)}
            </p>
        `;
    } catch (error) {
        panel.innerHTML = `<h3>Root Cause Analysis Error</h3><p>${escapeHTML(error.message)}</p>`;
        console.error("Root Cause error:", error);
    }
}function renderSensorAnalysis(data) {
    const normal = Number(data.normal_rows || 0);
    const anomalies = Number(data.anomalies_detected || 0);
    const total = Number(data.dataset_rows_analyzed || 0);
    const records = Array.isArray(data.anomalies) ? data.anomalies : [];
    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    const rows = records.slice(0, 10).map(item => `
        <tr>
            <td>${escapeHTML(item.date || "N/A")}</td>
            <td>${Number(item.row)}</td>
            <td>${Number(item.score).toFixed(5)}</td>
        </tr>
    `).join("");
    chartContainer.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0;">
            <div style="padding:16px;background:#142b3c;border-radius:10px;">
                <small style="color:#a9bac8;">ROWS ANALYZED</small>
                <h2 style="color:white;margin:8px 0;">${total}</h2>
            </div>
            <div style="padding:16px;background:#142b3c;border-radius:10px;">
                <small style="color:#a9bac8;">NORMAL ROWS</small>
                <h2 style="color:#35d6a0;margin:8px 0;">${normal}</h2>
            </div>
            <div style="padding:16px;background:#142b3c;border-radius:10px;">
                <small style="color:#a9bac8;">ANOMALIES</small>
                <h2 style="color:#ff8c79;margin:8px 0;">${anomalies}</h2>
            </div>
        </div>
        <div id="blackbox-result-chart" style="width:100%;min-height:280px;"></div>
        <h4 style="color:#eaf2f8;margin:22px 0 10px;">Detected unusual records (first 10)</h4>
        <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;color:#dce7ef;text-align:left;">
                <thead>
                    <tr>
                        <th style="padding:10px;">Date</th>
                        <th style="padding:10px;">Row</th>
                        <th style="padding:10px;">Anomaly score</th>
                    </tr>
                </thead>
                <tbody>${rows || "<tr><td colspan='3'>No anomalies found.</td></tr>"}</tbody>
            </table>
        </div>
        <p style="color:#a9bac8;font-size:12px;margin-top:16px;">
            ${escapeHTML(data.interpretation)}
        </p>
    `;
    const panelTag = document.querySelector(".chart-panel .panel-tag");
    if (panelTag) panelTag.textContent = "ANALYSIS COMPLETE";
    const chart = document.getElementById("blackbox-result-chart");
    if (window.Plotly) {
        Plotly.newPlot(chart, [{
            x: ["Normal rows", "Anomalies"],
            y: [normal, anomalies],
            type: "bar",
            marker: { color: ["#35d6a0", "#ff8c79"] }
        }], {
            title: {
                text: "Sensor Data Analysis",
                font: { color: "#eaf2f8" }
            },
            paper_bgcolor: "rgba(0,0,0,0)",
            plot_bgcolor: "rgba(0,0,0,0)",
            font: { color: "#dce7ef" },
            margin: { t: 50, l: 45, r: 20, b: 50 },
            yaxis: { title: "Number of records", gridcolor: "#294052" },
            xaxis: { gridcolor: "#294052" }
        }, { responsive: true, displayModeBar: false });
    } else {
        chart.textContent =
            `Normal rows: ${normal} | Anomalies: ${anomalies}. Plotly library unavailable.`;
    }
}
// DISPLAY RESULTS FOR IMAGE, AUDIO AND DOCUMENT EVIDENCE
function showEvidenceAnalysis(type, result) {
    let panel = document.getElementById("evidence-analysis-results");
    if (!panel) {
        panel = document.createElement("div");
        panel.id = "evidence-analysis-results";
        panel.style.cssText = "margin-top:24px;padding:22px;background:#102638;border:1px solid #29475a;border-radius:12px;color:#eaf2f8;";
        const uploadFooter = document.querySelector(".upload-footer");
        if (uploadFooter) {
            uploadFooter.insertAdjacentElement("afterend", panel);
        } else {
            document.body.appendChild(panel);
        }
        const heading = document.createElement("h3");
        heading.textContent = "Evidence Analysis Results";
        heading.style.marginBottom = "18px";
        panel.appendChild(heading);
    }
    const card = document.createElement("div");
    card.style.cssText = "padding:16px;margin:12px 0;background:#142b3c;border:1px solid #29475a;border-radius:10px;";
    const title = document.createElement("h4");
    title.textContent = `${type.toUpperCase()} ANALYSIS — ${result.filename || "Evidence"}`;
    title.style.color = "#35d6a0";
    card.appendChild(title);
    const model = document.createElement("p");
    model.textContent = `Analyzer: ${result.model || "Evidence Analyzer"}`;
    card.appendChild(model);
    const details = {
        image: ["format", "width", "height", "brightness", "contrast"],
        audio: ["format", "duration_seconds", "sample_rate_hz", "channels", "total_samples", "peak_amplitude", "rms_amplitude", "clipping_percentage"],
        document: ["word_count", "character_count", "summary"]
    };
    (details[type] || []).forEach(key => {
        if (result[key] !== undefined) {
            const line = document.createElement("p");
            line.style.cssText = "margin:7px 0;color:#c4d3df;";
            line.textContent = `${key.replaceAll("_", " ")}: ${result[key]}`;
            card.appendChild(line);
        }
    });
    const findingsTitle = document.createElement("strong");
    findingsTitle.textContent = "Findings";
    findingsTitle.style.display = "block";
    findingsTitle.style.marginTop = "12px";
    card.appendChild(findingsTitle);
    const findings = Array.isArray(result.findings) ? result.findings : [];
    if (findings.length) {
        findings.forEach(item => {
            const line = document.createElement("p");
            line.textContent = `• ${typeof item === "string" ? item : JSON.stringify(item)}`;
            line.style.color = "#dce7ef";
            card.appendChild(line);
        });
    } else {
        const line = document.createElement("p");
        line.textContent = "No findings returned by this analyzer.";
        card.appendChild(line);
    }
    if (result.disclaimer) {
        const note = document.createElement("small");
        note.textContent = result.disclaimer;
        note.style.cssText = "display:block;margin-top:14px;color:#a9bac8;";
        card.appendChild(note);
    }
    panel.appendChild(card);
}
async function analyzeOtherEvidence(type, filename) {
    const endpoints = {
        image: "/api/analyze/image",
        audio: "/api/analyze/audio",
        document: "/api/analyze/document"
    };
    const response = await fetch(`${API_URL}${endpoints[type]}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename })
    });
    const result = await response.json();
    if (!response.ok || result.status !== "success") {
        throw new Error(result.error || `${type} analysis failed`);
    }
    showEvidenceAnalysis(type, result);
    return result;
}
// EVIDENCE UPLOAD AND ANALYSIS
uploadButton.addEventListener("click", async () => {
    const files = Object.entries(selectedFiles).filter(
        ([type, file]) => file !== null
    );
    if (!files.length) {
        fileStatus.textContent = "Please select at least one file.";
        return;
    }
    uploadButton.disabled = true;
    uploadButton.textContent = "Uploading...";
    const completed = [];
    try {
        for (const [type, file] of files) {
            fileStatus.textContent = `Uploading ${type}: ${file.name}`;
            const formData = new FormData();
            formData.append("file", file);
            formData.append("type", type);
            const response = await fetch(`${API_URL}/api/upload`, {
                method: "POST",
                body: formData
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || `${type} upload failed`);
            }
            const filename = result.saved_filename;
            if (type === "sensor") {
                latestSensorFilename = filename;
                const reportButton = document.getElementById("generate-report-btn");
                if (reportButton) reportButton.disabled = false;
                fileStatus.textContent = "Running sensor machine-learning analysis...";
                await analyzeSensor(filename);
            } else {
                fileStatus.textContent = `Running ${type} evidence analysis...`;
                await analyzeOtherEvidence(type, filename);
            }
            completed.push(type);
            selectedFiles[type] = null;
            const input = document.querySelector(`input[data-type="${type}"]`);
            if (input) input.value = "";
        }
        updateFileStatus();
        fileStatus.textContent =
            `Successfully uploaded and analyzed: ${completed.join(", ")}.`;
    } catch (error) {
        console.error("BLACKBOX AI error:", error);
        fileStatus.textContent = `Operation failed: ${error.message}`;
    } finally {
        uploadButton.disabled = false;
        uploadButton.textContent = "Upload Evidence →";
    }
});
// FORENSIC PDF REPORT GENERATION
const generateReportButton = document.getElementById("generate-report-btn");
const reportStatus = document.getElementById("report-status");
if (generateReportButton && reportStatus) {
    generateReportButton.addEventListener("click", async () => {
        if (!latestSensorFilename) {
            reportStatus.textContent = "Please upload a sensor CSV file first.";
            return;
        }
        generateReportButton.disabled = true;
        generateReportButton.textContent = "Generating PDF...";
        try {
            const response = await fetch(`${API_URL}/api/reports/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ filename: latestSensorFilename })
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || "Report generation failed.");
            }
            const summary = document.createElement("p");
            summary.textContent =
                `Report generated successfully. Dataset: ${result.summary.source_dataset} | Rows: ${result.summary.rows_analyzed} | Anomalies: ${result.summary.anomalies_detected} | Possible causes: ${result.summary.possible_causes_found}`;
            const downloadLink = document.createElement("a");
            downloadLink.href = `${API_URL}${result.download_url}`;
            downloadLink.textContent = "Download PDF Report";
            downloadLink.style.cssText =
                "display:inline-block;margin-top:12px;padding:12px 20px;background:#176B78;color:white;text-decoration:none;border-radius:8px;font-weight:600;";
            reportStatus.replaceChildren(summary, downloadLink);
            generateReportButton.textContent = "Generate Another Report";
        } catch (error) {
            reportStatus.textContent = `Error: ${error.message}`;
            generateReportButton.textContent = "Try Again";
        } finally {
            generateReportButton.disabled = !latestSensorFilename;
        }
    });
}
checkBackend();
console.log("BLACKBOX AI frontend initialized.");






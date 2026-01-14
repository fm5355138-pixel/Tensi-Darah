const PATIENT_LIST = JSON.parse(localStorage.getItem("patientList")) || [
    "Pak Haris", "Pak Kunto", "Pak Rubai",
    "Pak Sarif", "Pak Asri", "Pak Trison", "Pak Suryo", "Pak Haryo",
    "Bu Agit", "Bu Dwi", "Bu Sinta",
    "Bu Mini", "Bu Ira", "Bu Wati",
    "Bu Vero", "Bu Yanti", "Bu Yuha", "Bu Sarah", "Mbak Rayi",
    "Bang Faisal", "Bang Irul"
];

let currentPatientName = PATIENT_LIST[0];
let history = [];

function addNewPatient() {
    const input = document.getElementById("new-patient-name"); // ✔ FIX ID
    const name = input.value.trim();

    if (name === "") {
        alert("Nama pasien tidak boleh kosong!");
        return;
    }
    if (PATIENT_LIST.includes(name)) {
        alert("Nama pasien sudah ada!");
        return;
    }

    PATIENT_LIST.push(name);
    localStorage.setItem("patientList", JSON.stringify(PATIENT_LIST));

    fillPatientDropdown();
    document.getElementById("select-patient").value = name;
    currentPatientName = name;

    input.value = "";
    loadHistory();
    updateChartTitle();
}

function getTodayDateString() {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
}


function updateDateTime() {
    const now = new Date();
    const text = now.toLocaleString('id-ID', {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    document.getElementById("current-datetime").innerHTML = text;
}

function fillPatientDropdown() {
    const select = document.getElementById('select-patient');
    select.innerHTML = "";

    PATIENT_LIST.forEach(n => {
        const opt = document.createElement("option");
        opt.value = n;
        opt.textContent = n;
        select.appendChild(opt);
    });

    const last = localStorage.getItem("lastSelectedPatient");
    if (last && PATIENT_LIST.includes(last)) {
        currentPatientName = last;
        select.value = last;
    }

    loadHistory();
    updateChartTitle();
}

function changePatientFromDropdown() {
    currentPatientName = document.getElementById("select-patient").value;
    localStorage.setItem("lastSelectedPatient", currentPatientName);
    loadHistory();
    updateChartTitle();
}

function updateChartTitle() {
    document.querySelector('.chart-section h2').textContent = 
        `Perkembangan Tensi Darah Pasien: ${currentPatientName}`;
}

function getKlasifikasi(sys, dia) {
    if (sys > 180 || dia > 120) return { label: "Krisis Hipertensi", style: "krisis" };
    if (sys >= 140 || dia >= 90) return { label: "Hipertensi Tahap 2", style: "hpt2" };
    if (sys >= 130 || dia >= 80) return { label: "Hipertensi Tahap 1", style: "hpt1" };
    if (sys >= 120 && dia < 80) return { label: "Elevated", style: "elevated" };
    return { label: "Normal", style: "normal" };
}

function isInputTooRecent(dateString) {
    if (history.length === 0) return false;

    const last = history[history.length - 1];

    const newDate = new Date(dateString);
    const lastDate = new Date(last.dateForComparison);

    newDate.setHours(0,0,0,0);
    lastDate.setHours(0,0,0,0);

    return newDate.getTime() <= lastDate.getTime();
}

function getStorageKey() {
    return `tensiHistory_${currentPatientName.replace(/\s/g, "_")}`;
}

function saveHistory() {
    localStorage.setItem(getStorageKey(), JSON.stringify(history));
}

function loadHistory() {
    const data = localStorage.getItem(getStorageKey());
    history = data ? JSON.parse(data) : [];

    history.sort((a,b) => a.sortableDate - b.sortableDate);

    renderHistoryTable();
    drawChart();
}

function cekDanSimpan() {
    const dateVal = document.getElementById("check-date").value;
    const sys = parseInt(document.getElementById("systolic").value);
    const dia = parseInt(document.getElementById("diastolic").value);

    if (!dateVal || isNaN(sys) || isNaN(dia)) return alert("Isi tanggal & tensi dengan benar!");

    if (isInputTooRecent(dateVal)) return alert(`❌ ${currentPatientName} sudah input hari ini.`);

    const klas = getKlasifikasi(sys, dia);

    history.push({
        id: Date.now(),
        date: new Date(dateVal).toLocaleDateString("id-ID"),
        dateForComparison: dateVal,
        systolic: sys,
        diastolic: dia,
        classification: klas.label,
        style: klas.style,
        sortableDate: new Date(dateVal).getTime()
    });

    saveHistory();
    loadHistory();
}

function deleteRecord(id) {
    if (!confirm("Hapus data ini?")) return;
    history = history.filter(r => r.id !== id);
    saveHistory();
    loadHistory();
}

function hapusSemuaRiwayat() {
    if (!confirm("Hapus semua data pasien ini?")) return;
    localStorage.removeItem(getStorageKey());
    history = [];
    loadHistory();
}

function renderHistoryTable() {
    const body = document.getElementById("history-body");
    body.innerHTML = "";

    if (history.length === 0) {
        body.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#aaa;">Belum ada data.</td></tr>`;
        return;
    }

    history.forEach((r, i) => {
        const row = body.insertRow();
        row.innerHTML = `
            <td>${i+1}</td>
            <td>${r.date}</td>
            <td>${r.systolic}</td>
            <td>${r.diastolic}</td>
            <td class="${r.style}">${r.classification}</td>
            <td><button class="delete-btn" onclick="deleteRecord(${r.id})">Hapus</button></td>
        `;
    });
}

function drawChart() {
    const canvas = document.getElementById("tensiChart");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0,0,canvas.width,canvas.height);

    const data = history.slice(-10);

    if (data.length < 1) {
        ctx.fillStyle = "#aaa";
        ctx.textAlign = "center";
        ctx.fillText("Belum ada data", canvas.width/2, canvas.height/2);
        return;
    }

    const pad = 40;
    const width = canvas.width - 2*pad;
    const height = canvas.height - 2*pad;
    const maxBP = 200;
    const minBP = 60;

    function getY(v){ return canvas.height-pad - (v-minBP)/(maxBP-minBP)*height; }

    const stepX = width / (data.length - 1);

    ctx.strokeStyle = "#3a3a3a";
    ctx.beginPath();
    ctx.moveTo(pad,pad);
    ctx.lineTo(pad,canvas.height-pad);
    ctx.stroke();

    [200,160,120,80,60].forEach(bp=>{
        const y = getY(bp);
        ctx.fillStyle="#aaa";
        ctx.fillText(bp, pad-25,y+4);
        ctx.beginPath();
        ctx.moveTo(pad,y);
        ctx.lineTo(canvas.width-pad,y);
        ctx.stroke();
    });

    function drawLine(key, color){
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;

        data.forEach((r,i)=>{
            const x = pad + i*stepX;
            const y = getY(r[key]);
            if(i===0){
                ctx.beginPath();
                ctx.moveTo(x,y);
            }else{
                ctx.lineTo(x,y);
            }
            ctx.beginPath();
            ctx.arc(x,y,4,0,Math.PI*2);
            ctx.fillStyle=color;
            ctx.fill();
        });
        ctx.stroke();
    }

    drawLine("systolic","#00ffff");
    drawLine("diastolic","#ff4444");
}

window.onload = () => {
    fillPatientDropdown();
    document.getElementById("check-date").value = getTodayDateString();
    updateDateTime();
    setInterval(updateDateTime, 1000);
};

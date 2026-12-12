/* CASSA COMUNE - APP */
"use strict";

const DATA_FILE = "dati.json";

function el(id) { return document.getElementById(id); }

function euro(value) {
    return new Intl.NumberFormat("it-IT", {
        style: "currency", currency: "EUR"
    }).format(Number(value) || 0);
}

function formattaData(value) {
    if (!value) return "-";
    const p = String(value).split(/[-/]/);
    if (p.length === 3 && p[0].length === 4) {
        return `${p[2].padStart(2, "0")}/${p[1].padStart(2, "0")}/${p[0]}`;
    }
    return value;
}

function aggiornaRiepilogo(data) {
    if (el("saldoCassa")) el("saldoCassa").textContent = euro(data.saldo_cassa);
    if (el("totVersamenti")) el("totVersamenti").textContent = euro(data.totale_versamenti);
    if (el("totSpese")) el("totSpese").textContent = euro(data.totale_spese);
    if (el("numPartecipanti")) {
        el("numPartecipanti").textContent =
            new Intl.NumberFormat("it-IT").format((data.partecipanti || []).length);
    }
}

function creaCella(text, className) {
    const td = document.createElement("td");
    td.textContent = text;
    if (className) td.className = className;
    return td;
}

function aggiornaPartecipanti(data) {
    const table = el("tblPartecipanti");
    const tbody = table && table.querySelector("tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const partecipanti = [...(data.partecipanti || [])].sort((a, b) =>
        String(a.nome || "").localeCompare(String(b.nome || ""), "it", {sensitivity: "base"})
    );
    const versamenti = Array.isArray(data.versamenti) ? data.versamenti : [];

    if (!partecipanti.length) {
        const row = document.createElement("tr");
        const cell = creaCella("Nessun partecipante disponibile.", "empty");
        cell.colSpan = 4;
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    partecipanti.forEach((p, index) => {
        const records = versamenti.filter(v =>
            String(v.partecipante || "").trim().toLocaleLowerCase("it") ===
            String(p.nome || "").trim().toLocaleLowerCase("it")
        );
        const total = records.reduce((sum, v) => sum + (Number(v.importo) || 0), 0);

        const row = document.createElement("tr");
        const nameCell = document.createElement("td");
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "nome-partecipante";
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", `versamenti-${index}`);
        toggle.innerHTML = `<span class="freccia" aria-hidden="true">▸</span>`;
        const name = document.createElement("span");
        name.textContent = p.nome || "-";
        toggle.appendChild(name);
        toggle.title = `Mostra i versamenti di ${p.nome || "questo partecipante"}`;
        nameCell.appendChild(toggle);
        row.appendChild(nameCell);
        row.appendChild(creaCella(euro(p.versato), "importo"));
        row.appendChild(creaCella(euro(p.consumato), "importo"));

        const saldoCell = document.createElement("td");
        const saldo = document.createElement("span");
        const saldoValue = Number(p.saldo) || 0;
        saldo.className = saldoValue > 0 ? "saldo-positivo" :
            (saldoValue < 0 ? "saldo-negativo" : "");
        saldo.textContent = euro(saldoValue);
        saldoCell.appendChild(saldo);
        row.appendChild(saldoCell);
        tbody.appendChild(row);

        const detailRow = document.createElement("tr");
        detailRow.className = "riga-dettaglio";
        detailRow.hidden = true;
        detailRow.id = `versamenti-${index}`;
        const detailCell = document.createElement("td");
        detailCell.colSpan = 4;
        const panel = document.createElement("div");
        panel.className = "dettaglio-versamenti";

        const heading = document.createElement("div");
        heading.className = "dettaglio-intestazione";
        const title = document.createElement("strong");
        title.textContent = `Versamenti di ${p.nome}`;
        const totalLabel = document.createElement("span");
        totalLabel.textContent = `Totale: ${euro(total)}`;
        heading.append(title, totalLabel);
        panel.appendChild(heading);

        if (!records.length) {
            const empty = document.createElement("p");
            empty.className = "empty-dettaglio";
            empty.textContent = "Nessun versamento registrato.";
            panel.appendChild(empty);
        } else {
            const detailTable = document.createElement("table");
            detailTable.className = "tabella-dettaglio";
            const thead = document.createElement("thead");
            const headRow = document.createElement("tr");
            ["Data", "Importo", "Note"].forEach(label => {
                const th = document.createElement("th");
                th.textContent = label;
                headRow.appendChild(th);
            });
            thead.appendChild(headRow);
            detailTable.appendChild(thead);
            const detailBody = document.createElement("tbody");
            records.forEach(v => {
                const tr = document.createElement("tr");
                tr.appendChild(creaCella(formattaData(v.data), "data"));
                tr.appendChild(creaCella(euro(v.importo), "importo"));
                tr.appendChild(creaCella(v.note || "-"));
                detailBody.appendChild(tr);
            });
            detailTable.appendChild(detailBody);
            panel.appendChild(detailTable);
        }

        detailCell.appendChild(panel);
        detailRow.appendChild(detailCell);
        tbody.appendChild(detailRow);

        toggle.addEventListener("click", () => {
            const isOpen = !detailRow.hidden;
            detailRow.hidden = isOpen;
            toggle.setAttribute("aria-expanded", String(!isOpen));
            toggle.querySelector(".freccia").textContent = isOpen ? "▸" : "▾";
            toggle.classList.toggle("aperto", !isOpen);
        });
    });
}

function aggiornaSpese(data) {
    const table = el("tblSpese");
    const tbody = table && table.querySelector("tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    const spese = Array.isArray(data.ultime_spese) ? data.ultime_spese :
        (Array.isArray(data.movimenti) ? data.movimenti : []);
    if (!spese.length) {
        const row = document.createElement("tr");
        const cell = creaCella("Nessuna spesa disponibile.", "empty");
        cell.colSpan = 5;
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }
    spese.forEach(s => {
        const row = document.createElement("tr");
        row.appendChild(creaCella(formattaData(s.data), "data"));
        row.appendChild(creaCella(s.descrizione || "-"));
        row.appendChild(creaCella(s.categoria || "-"));
        row.appendChild(creaCella(euro(s.importo), "importo"));
        row.appendChild(creaCella(s.pagato_da || "-"));
        tbody.appendChild(row);
    });
}

function mostraErrore(message) {
    const main = document.querySelector("main");
    if (!main) return;
    let box = document.querySelector(".error");
    if (!box) {
        box = document.createElement("div");
        box.className = "error";
        main.insertBefore(box, main.firstChild);
    }
    box.textContent = message;
}

async function caricaDati() {
    try {
        const response = await fetch(DATA_FILE, {cache: "no-store"});
        if (!response.ok) throw new Error(`Errore HTTP ${response.status}`);
        const data = await response.json();
        aggiornaRiepilogo(data);
        aggiornaPartecipanti(data);
        aggiornaSpese(data);
        console.log("Dati caricati correttamente.");
    } catch (error) {
        console.error("Errore caricamento dati:", error);
        mostraErrore("Impossibile caricare i dati della cassa.");
    }
}

document.addEventListener("DOMContentLoaded", caricaDati);

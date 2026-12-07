"use strict";

const { vehicles, models } = vehicleCatalog;
const query = document.getElementById("query");
const brand = document.getElementById("brand");
const tableBody = document.getElementById("vehicle-rows");
const headers = [...document.querySelectorAll("button[data-sort]")];
const dialog = document.getElementById("vehicle-dialog");
const counts = document.getElementById("result-count");
const empty = document.getElementById("empty");
const collator = new Intl.Collator("de", { numeric: true });
const number = new Intl.NumberFormat("de-DE");
const meters = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const leasingTerm = 48;
const file = (vehicle) => `assets/${vehicle.key}.webp`;
let sort = "price";
let direction = 1;

for (const name of [...new Set(Object.values(models).map((model) => model.brand))].sort(collator.compare)) {
  brand.add(new Option(name, name));
}

function make(tag, label, className) {
  const item = document.createElement(tag);
  if (label) item.textContent = label;
  if (className) item.className = className;
  return item;
}

function external(label, url, accessibleLabel) {
  const link = make("a", label, "out-link");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  if (accessibleLabel) link.setAttribute("aria-label", accessibleLabel);
  return link;
}

function valueLabel(value, unit, format = number) {
  return value == null ? "–" : `${format.format(value)} ${unit}`;
}

function effectiveLeasingRate(offer) {
  return offer ? offer.monthly + offer.delivery / leasingTerm : null;
}

function stats(vehicle) {
  return [
    ["Barpreis", valueLabel(vehicle.price, "€")],
    ["Leasing effektiv", valueLabel(effectiveLeasingRate(vehicle.leasing), "€/Monat", meters), "", vehicle.leasing],
    ["Akku", valueLabel(vehicle.battery, "kWh"), vehicle.batteryBasis],
    ["DC max.", valueLabel(vehicle.charge, "kW")],
    ["10–80 %", valueLabel(vehicle.time, "min"), vehicle.timeNote],
    ["Länge", valueLabel(vehicle.length / 1000, "m", meters)],
    ["Heck", valueLabel(vehicle.boot, "l")],
    ["Frunk", valueLabel(vehicle.frunk, "l")],
  ];
}

function openDetails(vehicle) {
  const model = models[vehicle.key];
  const photo = dialog.querySelector(".detail-photo");
  photo.src = file(vehicle);
  photo.alt = vehicle.key === "id4-2022"
    ? "Referenzfoto des VW ID.4, Modelljahr 2022"
    : `Modellfoto: ${vehicle.name}`;
  document.getElementById("detail-title").textContent = vehicle.name;
  document.getElementById("detail-description").textContent = vehicle.description;
  document.getElementById("detail-specs").replaceChildren(...stats(vehicle).map(([label, value, note, offer]) => {
    const group = make("div");
    const detail = make("dd", note ? `${value} · ${note}` : value);
    if (offer) {
      detail.append(make("small",
        ` · ${valueLabel(offer.monthly, "€/Monat", meters)} Rate + ${valueLabel(offer.delivery, "€")} Überführung · Stand ${offer.date}`));
    }
    group.append(make("dt", label), detail);
    return group;
  }));
  document.getElementById("detail-links").replaceChildren(
    external("Hersteller", model.manufacturer),
    external("Modellseite", model.model),
    external("Datenquelle", vehicle.source),
    external("Bildquelle", model.photo),
  );
  if (vehicle.leasing) {
    document.getElementById("detail-links").append(external("Leasingangebot", vehicle.leasing.source));
  }
  const credit = document.getElementById("photo-credit");
  credit.hidden = !model.photoCredit;
  credit.replaceChildren();
  if (model.photoCredit) {
    credit.append("Foto: ", external(model.photoCredit, model.photoOrigin), " · ",
      external(model.licenseName, model.licenseUrl), " · verkleinert");
  }
  dialog.showModal();
}

function createRow(vehicle) {
  const model = models[vehicle.key];
  const row = make("tr");
  if (vehicle.key === "id4-2022") {
    row.id = "mein-id4";
    row.className = "own-row";
  }
  const heading = make("th");
  heading.scope = "row";
  const details = make("button", "", "model-heading");
  details.type = "button";
  details.setAttribute("aria-haspopup", "dialog");
  details.setAttribute("aria-label", `Details zu ${vehicle.name}`);
  details.addEventListener("click", () => openDetails(vehicle));

  const photo = make("img", "", "thumb");
  photo.src = file(vehicle);
  photo.alt = "";
  photo.width = 78;
  photo.height = 51;
  photo.loading = "lazy";
  const caption = make("span", vehicle.title);
  if (vehicle.version) caption.append(make("small", vehicle.version));
  details.append(photo, caption);
  heading.append(details);
  row.append(heading);

  for (const [, value, note, offer] of stats(vehicle)) {
    const cell = make("td");
    if (offer) {
      const link = external(value, offer.source, `Leasingangebot für ${vehicle.name}: ${value}`);
      link.classList.add("leasing-link");
      cell.append(link, make("small", `Stand ${offer.date}`));
    } else {
      cell.textContent = value;
    }
    if (note) cell.append(make("small", note));
    row.append(cell);
  }

  const links = make("td", "", "row-links");
  links.append(
    external("Modell", model.model, `Modellseite für ${vehicle.name} öffnen`),
    external("Hersteller", model.manufacturer, `Website von ${model.brand} öffnen`),
  );
  row.append(links);
  return row;
}

function compare(first, second) {
  const a = sort === "leasing" ? effectiveLeasingRate(first.leasing) : first[sort];
  const b = sort === "leasing" ? effectiveLeasingRate(second.leasing) : second[sort];
  if (a == null || b == null) return Number(a == null) - Number(b == null);
  const delta = sort === "name" ? collator.compare(a, b) : a - b;
  return delta * direction || first.id - second.id;
}

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function render() {
  const search = normalize(query.value.trim());
  const visible = vehicles.filter((vehicle) => {
    const model = models[vehicle.key];
    return (!brand.value || model.brand === brand.value) &&
      normalize(`${vehicle.name} ${model.brand}`).includes(search);
  }).sort(compare);
  tableBody.replaceChildren(...visible.map(createRow));
  counts.textContent = `${visible.length} von ${vehicles.length} Einträgen`;
  empty.hidden = visible.length > 0;
  for (const button of headers) {
    const active = button.dataset.sort === sort;
    const heading = button.closest("th");
    if (active) heading.setAttribute("aria-sort", direction === 1 ? "ascending" : "descending");
    else heading.removeAttribute("aria-sort");
    button.querySelector("span").textContent = active ? (direction === 1 ? "↑" : "↓") : "↕";
  }
}

for (const button of headers) {
  button.addEventListener("click", () => {
    const key = button.dataset.sort;
    direction = sort === key ? -direction : 1;
    sort = key;
    render();
  });
}

query.addEventListener("input", render);
brand.addEventListener("change", render);
dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
document.querySelector(".my-car-link").addEventListener("click", () => {
  if (!document.getElementById("mein-id4")) {
    query.value = "";
    brand.value = "";
    render();
  }
  document.querySelector("#mein-id4 .model-heading").focus({ preventScroll: true });
});

render();

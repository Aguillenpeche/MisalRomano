const readRoot = document.getElementById("read_root");
readRoot.style.display = "none";
const loadingReader = document.getElementById("loadingspinner");

const createElement = function(elementTag, clazz, innerHtml) {
  var element = document.createElement(elementTag);
  if (clazz) {
    element.setAttribute("class", clazz);
  }
  element.innerHTML = innerHtml;
  return element;
};

const sectionExists = function(sectionTag, data) {
  return data[sectionTag] && data[sectionTag].title;
};

const createSection = function(sectionTag, data) {
  readRoot.appendChild(
    createElement("h3", "sectionTitle", data[sectionTag].title)
  );

  if (data[sectionTag].cita) {
    readRoot.appendChild(createElement("p", "cita", data[sectionTag].cita));
  }

  if (data[sectionTag].resum) {
    readRoot.appendChild(
      createElement("p", "cita_text", data[sectionTag].resum)
    );
  }

  readRoot.appendChild(
    createElement("p", "sectionText", data[sectionTag].text)
  );
};

const renderDayContent = function(data) {
  // Title
  readRoot.appendChild(createElement("h1", "h1", data.day_title));

  // Primera lectura
  if (sectionExists("lectura#0", data)) {
    createSection("lectura#0", data);
  }
  // Salm
  if (sectionExists("salm", data)) {
    createSection("salm", data);
  }

  // Lectura segona
  if (sectionExists("lectura#1", data)) {
    createSection("lectura#1", data);
  }

  // Evangeli
  if (sectionExists("evangeli", data)) {
    createSection("evangeli", data);
  }

  // Lectio Divina
  if (sectionExists("lectio_divina", data)) {
    createSection("lectio_divina", data);
  }
};

const lang = globLocale;
let day = moment().format("YYYY-MM-DD");

const urlParams = new URLSearchParams(window.location.search);
const dayParm = urlParams.get("day");
const modeParm = urlParams.get("mode");

if (dayParm) {
  day = dayParm;
}

if (modeParm === "t") {
  day = moment()
    .add(1, "days")
    .format("YYYY-MM-DD");
} else if (modeParm === "y") {
  day = moment()
    .subtract(1, "days")
    .format("YYYY-MM-DD");
}

$.ajax({
  type: "GET",
  url:
    "https://gxvchjojub.execute-api.eu-west-1.amazonaws.com/production/getmissafreecontent?lang=" +
    lang +
    "&day=" +
    day,
  contentType: "application/json"
}).done(function(data) {
  loadingReader.style.display = "none";
  readRoot.style.display = "block";
  renderDayContent(data);
});

var fontSize = 1;
var lineHeight = 1.5;

function zoomIn() {
  fontSize += 0.1;
  lineHeight += 0.1;
  readRoot.style.fontSize = fontSize + "em";
  readRoot.style.lineHeight = lineHeight + "em";
}
function zoomOut() {
  fontSize -= 0.1;
  lineHeight -= 0.1;
  readRoot.style.fontSize = fontSize + "em";
  readRoot.style.lineHeight = lineHeight + "em";
}

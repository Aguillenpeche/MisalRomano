let globLocale = "es";

if (window.location.href.indexOf(".cat") !== -1) {
  globLocale = "ca";
}

const locales = {
  titleLogo: {
    ca: "assets/img/logo_ca.png",
    es: "assets/img/logo_es.png"
  },
  phone_1: {
    ca: "assets/img/s9_home_cat.png",
    es: "assets/img/s9_home_cast.png"
  },
  videoPreview: {
    ca: "assets/img/video_preview_cat.png",
    es: "assets/img/video_preview_cast.png"
  },
  ipad: {
    ca: "assets/img/ipad_cat.png",
    es: "assets/img/ipad_cast.png"
  },
  ipad_help: {
    ca: "assets/img/ipad_help_cat.png",
    es: "assets/img/ipad_help_cast.png"
  },
  phone_2: {
    ca: "assets/img/s9_features_cat.png",
    es: "assets/img/s9_features_cast.png"
  },
  who: {
    ca: "https://www.claret.cat/llibreria/qui-som/",
    es: "https://www.claret.cat/es/libreria/quienes-somos/"
  },
  subscribe: {
    ca: "https://www.claret.cat/ca/la-misa",
    es: "https://www.claret.cat/es/la-misa"
  },
  bookshop: {
    ca: "https://www.claret.cat",
    es: "https://www.claret.cat/es/"
  },
  video: {
    ca: "https://www.youtube.com/watch?v=oWn3BldBbO8",
    es: "https://www.youtube.com/watch?v=hxcFwrV4QKs"
  },
  optin: {
    ca: "https://usuaris.missadecadadia.cat",
    es: "https://usuarios.misadecadadia.es"
  },
  contact_success: {
    ca:
      "Petició enviada correctament. En els propers dies ens posarem en contacte amb vostè. Moltes gràcies",
    es:
      "Petición enviada correctamente. En los siguientes días nos pondremos en contacto con usted. Muchas gracias."
  },
  contact_error: {
    ca:
      "Error en enviar la seva petició. Torni-ho a intentar més tard, o si ho prefereix, enviï un correu electrònic a app@claret.cat. Disculpi les molèsties",
    es:
      "Error en enviar su petición. Vuelvalo a intentar más tarde, o si lo prefiere, envie un correo electrónico a app@claret.cat. Disculpe las molestias"
  },
  contact_name: {
    ca: "Nom complet",
    es: "Nombre completo"
  },
  contact_email: {
    ca: "Direcció email",
    es: "Dirección email"
  },
  contact_message: {
    ca: "Missatge",
    es: "Mensaje"
  },
  contact_submit: {
    ca: "Enviar",
    es: "Enviar"
  },
  contact_name_error: {
    ca: "Siusplau, introdueix el teu nom complert",
    es: "Porfavor, introduce tu nombre completo"
  },
  contact_email_error: {
    ca: "Siusplau, introdueix un correu electrònic vàlid",
    es: "Porfavor, introduce un correo electrónico válido"
  },
  contact_message_error: {
    ca: "Siusplau, introdueix un missatge",
    es: "Porfavor, introduce un mensaje"
  }
};

window.locales = locales;
window.globLocale = globLocale;

function localizeElementSrc(id) {
  localizeElementAttr(id, "src");
}

function localizeElementHref(id) {
  localizeElementAttr(id, "href");
}
function localizeElementAttr(id, attr) {
  if (document.getElementById(id) && document.getElementById(id) !== null) {
    const localeElement = locales[id];
    const locale = globLocale;

    document.getElementById(id).setAttribute(attr, localeElement[locale]);
  }
}

localizeElementSrc("titleLogo");
localizeElementSrc("phone_1");
localizeElementSrc("titleLogo");
localizeElementSrc("ipad");
localizeElementSrc("phone_2");
localizeElementSrc("ipad_help");

localizeElementHref("who");
localizeElementHref("subscribe");
localizeElementHref("bookshop");
localizeElementHref("optin");
localizeElementHref("video");

localizeElementAttr("contact_name", "placeholder");
localizeElementAttr("contact_email", "placeholder");
localizeElementAttr("contact_message", "placeholder");
localizeElementAttr("contact_submit", "value");

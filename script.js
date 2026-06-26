const apiKey = "229bd726e63509dde1b988797b2acba2";

const ciudadInput = document.getElementById("ciudad");
const buscarBtn = document.getElementById("buscar");
const resultado = document.getElementById("resultado");
const cargarCapitalesBtn = document.getElementById("cargarCapitales");
const filtroCapital = document.getElementById("filtroCapital");
const estadoMapa = document.getElementById("estadoMapa");
const listaCapitales = document.getElementById("listaCapitales");

let mapa;
let grupoMarcadores;
let capitales = [];

function formatearHora(unix, timezone = 0) {
    if (!unix) return "Sin dato";

    const fecha = new Date((unix + timezone) * 1000);
    return fecha.toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC"
    });
}

function formatearFecha(unix, timezone = 0) {
    if (!unix) return "Sin dato";

    const fecha = new Date((unix + timezone) * 1000);
    return fecha.toLocaleString("es-AR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC"
    });
}

function dato(valor, unidad = "") {
    if (valor === undefined || valor === null || valor === "") return "Sin dato";
    return `${valor}${unidad}`;
}

function crearFilaDato(nombre, valor) {
    return `
        <div class="dato">
            <span>${nombre}</span>
            <strong>${valor}</strong>
        </div>
    `;
}

function crearDetallesCompletos(data) {
    return `
        <details class="json-card">
            <summary>Ver respuesta completa de la API</summary>
            <pre>${JSON.stringify(data, null, 2)}</pre>
        </details>
    `;
}

function renderClima(data) {
    const clima = data.weather?.[0] || {};
    const icono = clima.icon
        ? `https://openweathermap.org/img/wn/${clima.icon}@4x.png`
        : "";

    resultado.className = "resultado";
    resultado.innerHTML = `
        <article class="clima-principal">
            <div>
                <p class="etiqueta">${dato(data.sys?.country)} · ${formatearFecha(data.dt, data.timezone)}</p>
                <h2>${data.name}</h2>
                <p class="descripcion">${dato(clima.description)}</p>
            </div>
            <div class="temperatura">
                ${icono ? `<img src="${icono}" alt="${dato(clima.description)}">` : ""}
                <strong>${Math.round(data.main?.temp ?? 0)}°C</strong>
            </div>
        </article>

        <section class="grid-datos">
            ${crearFilaDato("Sensacion termica", dato(data.main?.feels_like, "°C"))}
            ${crearFilaDato("Temperatura minima", dato(data.main?.temp_min, "°C"))}
            ${crearFilaDato("Temperatura maxima", dato(data.main?.temp_max, "°C"))}
            ${crearFilaDato("Presion", dato(data.main?.pressure, " hPa"))}
            ${crearFilaDato("Humedad", dato(data.main?.humidity, "%"))}
            ${crearFilaDato("Presion a nivel del mar", dato(data.main?.sea_level, " hPa"))}
            ${crearFilaDato("Presion a nivel del suelo", dato(data.main?.grnd_level, " hPa"))}
            ${crearFilaDato("Visibilidad", dato(data.visibility, " m"))}
            ${crearFilaDato("Viento", dato(data.wind?.speed, " m/s"))}
            ${crearFilaDato("Direccion del viento", dato(data.wind?.deg, "°"))}
            ${crearFilaDato("Rafaga", dato(data.wind?.gust, " m/s"))}
            ${crearFilaDato("Nubes", dato(data.clouds?.all, "%"))}
            ${crearFilaDato("Lluvia 1h", dato(data.rain?.["1h"], " mm"))}
            ${crearFilaDato("Lluvia 3h", dato(data.rain?.["3h"], " mm"))}
            ${crearFilaDato("Nieve 1h", dato(data.snow?.["1h"], " mm"))}
            ${crearFilaDato("Nieve 3h", dato(data.snow?.["3h"], " mm"))}
            ${crearFilaDato("Amanecer", formatearHora(data.sys?.sunrise, data.timezone))}
            ${crearFilaDato("Atardecer", formatearHora(data.sys?.sunset, data.timezone))}
            ${crearFilaDato("Latitud", dato(data.coord?.lat))}
            ${crearFilaDato("Longitud", dato(data.coord?.lon))}
            ${crearFilaDato("Zona horaria", dato(data.timezone, " seg"))}
            ${crearFilaDato("ID ciudad", dato(data.id))}
            ${crearFilaDato("Codigo API", dato(data.cod))}
            ${crearFilaDato("Base", dato(data.base))}
        </section>

        ${crearDetallesCompletos(data)}
    `;
}

async function obtenerClimaPorCiudad(ciudad, codigoPais = "") {
    const consulta = codigoPais ? `${ciudad},${codigoPais}` : ciudad;
    const res = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(consulta)}&units=metric&lang=es&appid=${apiKey}`
    );
    const data = await res.json();

    if (data.cod !== 200) {
        throw new Error(data.message || "Ciudad no encontrada");
    }

    return data;
}

async function buscarCiudad() {
    const ciudad = ciudadInput.value.trim();
    if (!ciudad) {
        alert("Ingrese una ciudad");
        return;
    }

    resultado.className = "resultado estado-vacio";
    resultado.textContent = "Buscando clima...";

    try {
        const data = await obtenerClimaPorCiudad(ciudad);
        renderClima(data);
    } catch (error) {
        resultado.className = "resultado estado-vacio";
        resultado.textContent = "No se pudo encontrar esa ciudad o conectar con la API.";
    }
}

function iniciarMapa() {
    if (mapa) return;

    mapa = L.map("mapa").setView([18, 0], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 10,
        attribution: "&copy; OpenStreetMap"
    }).addTo(mapa);
    grupoMarcadores = L.layerGroup().addTo(mapa);
}

async function obtenerClimaCapital(pais) {
    try {
        return await obtenerClimaPorCiudad(pais.capital, pais.codigo);
    } catch (error) {
        return null;
    }
}

function crearPopupCapital(pais) {
    const clima = pais.clima;

    if (!clima) {
        return `
            <strong>${pais.capital}</strong><br>
            ${pais.nombre}<br>
            Clima no cargado.
        `;
    }

    const descripcion = clima.weather?.[0]?.description || "Sin descripcion";
    const icono = clima.weather?.[0]?.icon
        ? `<img class="popup-icono" src="https://openweathermap.org/img/wn/${clima.weather[0].icon}.png" alt="${descripcion}">`
        : "";

    return `
        <div class="popup-clima">
            ${icono}
            <strong>${pais.capital}</strong>
            <span>${pais.nombre}</span>
            <b>${Math.round(clima.main.temp)}°C</b>
            <small>${descripcion}</small>
            <small>Humedad: ${clima.main.humidity}% · Viento: ${clima.wind.speed} m/s</small>
        </div>
    `;
}

function renderListaCapitales() {
    const filtro = filtroCapital.value.trim().toLowerCase();
    const filtradas = capitales.filter((pais) => {
        return pais.nombre.toLowerCase().includes(filtro) || pais.capital.toLowerCase().includes(filtro);
    });

    listaCapitales.innerHTML = filtradas.map((pais) => {
        const clima = pais.clima;
        const temp = clima ? `${Math.round(clima.main.temp)}°C` : "--";
        const desc = clima?.weather?.[0]?.description || "Clima pendiente";

        return `
            <button class="capital-item" data-capital="${pais.capital}">
                <span>
                    <strong>${pais.capital}</strong>
                    <small>${pais.nombre}</small>
                </span>
                <b>${temp}</b>
                <small>${desc}</small>
            </button>
        `;
    }).join("");
}

function renderMarcadores() {
    grupoMarcadores.clearLayers();

    capitales.forEach((pais) => {
        const marker = L.marker(pais.latlng).addTo(grupoMarcadores);
        marker.bindPopup(crearPopupCapital(pais));
        pais.marker = marker;

        marker.on("click", async () => {
            if (!pais.clima) {
                pais.clima = await obtenerClimaCapital(pais);
                marker.setPopupContent(crearPopupCapital(pais));
                renderListaCapitales();
            }
        });
    });
}

async function cargarClimasCapitales() {
    iniciarMapa();
    cargarCapitalesBtn.disabled = true;
    estadoMapa.textContent = "Cargando paises y capitales...";

    try {
        const res = await fetch("https://restcountries.com/v3.1/all?fields=name,capital,capitalInfo,cca2");
        const paises = await res.json();

        capitales = paises
            .filter((pais) => pais.capital?.[0] && pais.capitalInfo?.latlng?.length === 2)
            .map((pais) => ({
                nombre: pais.name.common,
                capital: pais.capital[0],
                codigo: pais.cca2,
                latlng: pais.capitalInfo.latlng,
                clima: null,
                marker: null
            }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre));

        estadoMapa.textContent = `Capitales cargadas: ${capitales.length}. Consultando clima...`;
        renderMarcadores();
        renderListaCapitales();

        for (let i = 0; i < capitales.length; i++) {
            capitales[i].clima = await obtenerClimaCapital(capitales[i]);
            if (capitales[i].marker) {
                capitales[i].marker.setPopupContent(crearPopupCapital(capitales[i]));
            }

            if (i % 8 === 0 || i === capitales.length - 1) {
                estadoMapa.textContent = `Climas cargados: ${i + 1} de ${capitales.length}`;
                renderListaCapitales();
            }
        }

        estadoMapa.textContent = `Mapa listo: ${capitales.length} capitales.`;
    } catch (error) {
        estadoMapa.textContent = "No se pudo cargar el mapa de capitales.";
    } finally {
        cargarCapitalesBtn.disabled = false;
    }
}

buscarBtn.addEventListener("click", buscarCiudad);
ciudadInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") buscarCiudad();
});

cargarCapitalesBtn.addEventListener("click", cargarClimasCapitales);
filtroCapital.addEventListener("input", renderListaCapitales);
listaCapitales.addEventListener("click", (event) => {
    const item = event.target.closest(".capital-item");
    if (!item) return;

    const pais = capitales.find((capital) => capital.capital === item.dataset.capital);
    if (!pais) return;

    mapa.setView(pais.latlng, 5);
    pais.marker.openPopup();
});

iniciarMapa();

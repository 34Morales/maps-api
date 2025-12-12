//NOTAAA ** LAS IAs NO ESTÁN ENTRENADAS PARA ESTA VERSIÓN DE MAPS,
//FAVOR DE VERIFICAR LA DOCUMENTACIÓN
// no olvidar habilitar Maps Service, places Service (new) y geolocation services
//https://developers.google.com/maps/documentation/javascript/examples/place-text-search#maps_place_text_search-javascript

//https://developers.google.com/maps/documentation/javascript/examples/place-photos


let map;
let service;
let markers = [];
let infoWindow;
const center = { lat: 30.378746, lng: -107.880062 };
const restaurantListElement = document.getElementById("restaurants-list");
let currentSearch = "Tacos, comida, restaurantes";
let savedPlaces = []; // ← Lugares guardados para cálculos
let getPhotoUrlFunction;
let averageMarker;

// ================================
// INICIALIZAR MAPA
// ================================
async function initMap() {
    const { Place, getPhotoUrl } = await google.maps.importLibrary("places");
    getPhotoUrlFunction = getPhotoUrl;

    map = new google.maps.Map(document.getElementById("map"), {
        center: center,
        zoom: 14,
        mapId: "ITSNCG-MAP",
    });

    infoWindow = new google.maps.InfoWindow();
    findPlaces(currentSearch);
}

// ================================
// LIMPIAR MARCADORES
// ================================
function clearMarkers() {
    markers.forEach((m) => m.setMap(null));
    markers = [];

    if (infoWindow) infoWindow.close();
    if (restaurantListElement) restaurantListElement.innerHTML = "";
    if (averageMarker) averageMarker.setMap(null);
}

// ================================
// AGREGAR MARCADOR + CARD
// ================================
async function addMarkerAndDisplay(place, bounds) {
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

    const marker = new AdvancedMarkerElement({
        map,
        position: place.location,
        title: place.displayName,
    });

    markers.push(marker);
    bounds.extend(place.location);
    displayRestaurant(place);

    marker.addListener("click", () => {
        infoWindow.setContent(`
            <div class="info-window-content">
                <h6 class="fw-bold">${place.displayName}</h6>
                <p>${place.formattedAddress || "Dirección no disponible"}</p>
                <div class="rating text-warning">⭐ ${place.rating || "N/A"}</div>
            </div>
        `);
        infoWindow.open({ anchor: marker, map });
        map.panTo(place.location);
    });
}

// ================================
// BUSCAR LUGARES (NEW API)
// ================================
async function findPlaces(searchText) {
    clearMarkers();

    const { Place } = await google.maps.importLibrary("places");

    const request = {
        textQuery: searchText,
        fields: [
            "displayName",
            "location",
            "businessStatus",
            "rating",
            "photos",
            "formattedAddress",
            "userRatingCount"
        ],
        locationBias: center,
        maxResultCount: 20,
        language: "es-MX",
        region: "mx",
        isOpenNow: false,
    };

    const { places } = await Place.searchByText(request);

    savedPlaces = places; // <-- GUARDAR LUGARES

    const { LatLngBounds } = await google.maps.importLibrary("core");
    const bounds = new LatLngBounds();

    if (places.length) {
        for (const place of places) {
            await addMarkerAndDisplay(place, bounds);
        }
        map.fitBounds(bounds);

        // === AQUI SE CUMPLEN LOS REQUISITOS ===
        calculateAveragePoint();
        orderByRating();
        orderByReviews();
        filterByDistance(1500); 
        findNearAndFarPoints();

    } else {
        restaurantListElement.innerHTML = `<p class='text-center mt-4'>No se encontraron resultados.</p>`;
    }
}

// ================================
// MOSTRAR TARJETA EN SIDEBAR
// ================================
async function displayRestaurant(place) {
    if (!restaurantListElement) return;

    let photoUrl = "";

    if (place.photos?.length > 0) {
        photoUrl = place.photos[0].getURI({
            maxWidth: 400,
            maxHeight: 200,
        });
    }

    const card = `
        <div class="restaurant-card p-3" onclick="map.panTo({lat:${place.location.lat}, lng:${place.location.lng}}); map.setZoom(17);">
            <img src="${photoUrl}" class="w-100 restaurant-img" alt="${place.displayName}">
            <h6 class="mt-3 fw-bold">${place.displayName}</h6>
            <p class="text-muted">${place.formattedAddress || "Dirección no disponible"}</p>
            <p class="text-muted">${place.businessStatus || ""}</p>
            <div class="rating text-warning">⭐ ${place.rating || "N/A"} (${place.userRatingCount || 0})</div>
        </div>
    `;

    restaurantListElement.innerHTML += card;
}

// ================================
// BUSCAR CIUDAD
// ================================
async function searchCityAndPlaces(cityName) {
    const { Geocoder } = await google.maps.importLibrary("geocoding");
    const geocoder = new Geocoder();

    geocoder.geocode({ address: cityName }, (res, status) => {
        if (status === "OK" && res[0]) {
            const loc = res[0].geometry.location;
            center.lat = loc.lat();
            center.lng = loc.lng();
            map.setCenter(center);
            findPlaces(currentSearch);
        } else {
            alert("No se pudo encontrar la ciudad.");
        }
    });
}

// ================================
// 1️⃣ CALCULAR PUNTO PROMEDIO
// ================================
async function calculateAveragePoint() {
    if (!savedPlaces.length) return;

    let sumLat = 0, sumLng = 0;

    savedPlaces.forEach(p => {
        sumLat += p.location.lat;
        sumLng += p.location.lng;
    });

    const avg = {
        lat: sumLat / savedPlaces.length,
        lng: sumLng / savedPlaces.length
    };

    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

    averageMarker = new AdvancedMarkerElement({
        map,
        position: avg,
        title: "Centro Promedio",
        content: Object.assign(document.createElement("img"), {
            src: "https://cdn-icons-png.flaticon.com/512/854/854878.png",
            style: "width:45px"
        })
    });

    console.log("Centro promedio:", avg);
}

// ================================
// 2️⃣ ORDENAR POR CALIFICACIÓN
// ================================
function orderByRating() {
    const sorted = [...savedPlaces].sort(
        (a, b) => (b.rating || 0) - (a.rating || 0)
    );
    console.log("Ordenados por calificación:", sorted);
}

// ================================
// 3️⃣ ORDENAR POR NÚMERO DE COMENTARIOS
// ================================
function orderByReviews() {
    const sorted = [...savedPlaces].sort(
        (a, b) => (b.userRatingCount || 0) - (a.userRatingCount || 0)
    );
    console.log("Ordenados por comentarios:", sorted);
}

// ================================
// 4️⃣ FILTRAR POR DISTANCIA
// ================================
function filterByDistance(maxMeters) {
    const avgLat = savedPlaces.reduce((s,p)=>s+p.location.lat,0) / savedPlaces.length;
    const avgLng = savedPlaces.reduce((s,p)=>s+p.location.lng,0) / savedPlaces.length;

    const centerPoint = new google.maps.LatLng(avgLat, avgLng);

    const filtered = savedPlaces.filter(p => {
        const pos = new google.maps.LatLng(p.location.lat, p.location.lng);
        const dist = google.maps.geometry.spherical.computeDistanceBetween(centerPoint, pos);
        return dist <= maxMeters;
    });

    console.log(`Filtrados a menos de ${maxMeters}m:`, filtered);
    return filtered;
}

// ================================
// 5️⃣ ENCONTRAR PUNTO MÁS CERCANO Y MÁS LEJANO
// ================================
function findNearAndFarPoints() {
    if (savedPlaces.length < 2) return;

    const avgLat = savedPlaces.reduce((s,p)=>s+p.location.lat,0) / savedPlaces.length;
    const avgLng = savedPlaces.reduce((s,p)=>s+p.location.lng,0) / savedPlaces.length;

    const centerPoint = new google.maps.LatLng(avgLat, avgLng);

    let nearest = null, farthest = null;
    let minD = Infinity, maxD = -Infinity;

    savedPlaces.forEach(p => {
        const pos = new google.maps.LatLng(p.location.lat, p.location.lng);
        const dist = google.maps.geometry.spherical.computeDistanceBetween(centerPoint, pos);

        if (dist < minD) { minD = dist; nearest = p; }
        if (dist > maxD) { maxD = dist; farthest = p; }
    });

    console.log("Más cercano:", nearest);
    console.log("Más lejano:", farthest);

    new google.maps.Polyline({
        map,
        path: [
            { lat: nearest.location.lat, lng: nearest.location.lng },
            { lat: farthest.location.lat, lng: farthest.location.lng }
        ],
        strokeColor: "#FF0000",
        strokeWeight: 4
    });
}

// ================================
// BOTONES DE NAVEGACIÓN
// ================================
function searchCategory(type) {
    currentSearch = type;
    findPlaces(type);
}

// ================================
// EVENTOS
// ================================
document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("search-btn");
    const input = document.getElementById("location-input");

    btn.addEventListener("click", () => {
        const text = input.value.trim();
        if (text) searchCityAndPlaces(text);
    });

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") btn.click();
    });
});
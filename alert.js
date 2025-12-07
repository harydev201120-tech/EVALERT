// Global variables
let map;
let userMarker;
let userLocation = null;
let emergencyVehicles = [];
let isEmergencyMode = false;
let activeEmergency = null;
let watchId = null;
let alertSound;

// Icons for different vehicle types
const vehicleIcons = {
    ambulance: '🚑',
    fire: '🚒',
    police: '🚓'
};

// Initialize the application
function init() {
    initMap();
    startLocationTracking();
    alertSound = document.getElementById('alert-sound');
    
    // Simulate some emergency vehicles for demo
    setTimeout(() => {
        if (!isEmergencyMode) {
            simulateEmergencyVehicles();
        }
    }, 2000);
}

// Initialize the map
function initMap() {
    map = L.map('map').setView([28.6139, 77.2090], 13); // Default: New Delhi
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);
}

// Start tracking user location
function startLocationTracking() {
    if ('geolocation' in navigator) {
        watchId = navigator.geolocation.watchPosition(
            updateUserLocation,
            handleLocationError,
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
        );
    } else {
        alert('Geolocation is not supported by your browser');
    }
}

// Update user location
function updateUserLocation(position) {
    userLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude
    };
    
    // Update map
    if (userMarker) {
        userMarker.setLatLng([userLocation.lat, userLocation.lng]);
    } else {
        userMarker = L.marker([userLocation.lat, userLocation.lng], {
            icon: L.divIcon({
                html: '<div style="font-size: 24px;">📍</div>',
                className: 'user-marker',
                iconSize: [30, 30]
            })
        }).addTo(map).bindPopup('You are here');
        
        map.setView([userLocation.lat, userLocation.lng], 13);
    }
    
    // Update location display
    document.getElementById('user-location').textContent = 
        `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`;
    
    // Check proximity to emergency vehicles
    checkEmergencyProximity();
    
    // Update emergency vehicle location if in emergency mode
    if (isEmergencyMode && activeEmergency) {
        activeEmergency.lat = userLocation.lat;
        activeEmergency.lng = userLocation.lng;
        updateEmergencyMarker(activeEmergency);
    }
}

// Handle location errors
function handleLocationError(error) {
    console.error('Location error:', error);
    document.getElementById('user-location').textContent = 'Unable to detect';
}

// Switch between civilian and emergency mode
function switchMode(mode) {
    isEmergencyMode = (mode === 'emergency');
    
    document.getElementById('civilian-mode').classList.toggle('active', mode === 'civilian');
    document.getElementById('emergency-mode').classList.toggle('active', mode === 'emergency');
    document.getElementById('emergency-controls').classList.toggle('hidden', mode === 'civilian');
    
    if (mode === 'civilian') {
        deactivateEmergency();
        simulateEmergencyVehicles();
    } else {
        clearEmergencyVehicles();
    }
}

// Activate emergency alert
function activateEmergency() {
    if (!userLocation) {
        alert('Waiting for location...');
        return;
    }
    
    const vehicleType = document.getElementById('vehicle-type').value;
    
    activeEmergency = {
        id: 'user-emergency',
        type: vehicleType,
        lat: userLocation.lat,
        lng: userLocation.lng,
        active: true
    };
    
    emergencyVehicles.push(activeEmergency);
    addEmergencyMarker(activeEmergency);
    updateVehiclesList();
    
    document.getElementById('activate-alert').classList.add('hidden');
    document.getElementById('deactivate-alert').classList.remove('hidden');
    
    // Broadcast alert (in real app, this would use WebSocket/API)
    console.log('Emergency alert activated:', activeEmergency);
}

// Deactivate emergency alert
function deactivateEmergency() {
    if (activeEmergency) {
        emergencyVehicles = emergencyVehicles.filter(v => v.id !== 'user-emergency');
        if (activeEmergency.marker) {
            map.removeLayer(activeEmergency.marker);
        }
        activeEmergency = null;
        updateVehiclesList();
    }
    
    document.getElementById('activate-alert').classList.remove('hidden');
    document.getElementById('deactivate-alert').classList.add('hidden');
}

// Add emergency vehicle marker to map
function addEmergencyMarker(vehicle) {
    const icon = vehicleIcons[vehicle.type];
    
    vehicle.marker = L.marker([vehicle.lat, vehicle.lng], {
        icon: L.divIcon({
            html: `<div class="emergency-marker-icon">${icon}</div>`,
            className: 'emergency-marker',
            iconSize: [40, 40]
        })
    }).addTo(map).bindPopup(`${vehicle.type.toUpperCase()} - Emergency Vehicle`);
}

// Update emergency vehicle marker
function updateEmergencyMarker(vehicle) {
    if (vehicle.marker) {
        vehicle.marker.setLatLng([vehicle.lat, vehicle.lng]);
    }
}

// Calculate distance between two points (in km)
function calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Check proximity to emergency vehicles
function checkEmergencyProximity() {
    if (!userLocation || isEmergencyMode) return;
    
    let nearestVehicle = null;
    let minDistance = Infinity;
    
    emergencyVehicles.forEach(vehicle => {
        const distance = calculateDistance(
            userLocation.lat, userLocation.lng,
            vehicle.lat, vehicle.lng
        );
        
        if (distance < minDistance) {
            minDistance = distance;
            nearestVehicle = vehicle;
        }
    });
    
    // Show alert if vehicle is within 2km
    if (nearestVehicle && minDistance < 2) {
        showEmergencyBanner(nearestVehicle, minDistance);
    } else {
        hideEmergencyBanner();
    }
}

// Show emergency banner
function showEmergencyBanner(vehicle, distance) {
    const banner = document.getElementById('emergency-banner');
    const message = document.getElementById('emergency-message');
    const distanceEl = document.getElementById('emergency-distance');
    
    message.textContent = `${vehicle.type.toUpperCase()} approaching - Clear the road!`;
    distanceEl.textContent = `Distance: ${distance.toFixed(2)} km`;
    
    banner.classList.remove('hidden');
    
    // Play alert sound
    if (alertSound.paused) {
        alertSound.play().catch(e => console.log('Audio play failed:', e));
    }
}

// Hide emergency banner
function hideEmergencyBanner() {
    document.getElementById('emergency-banner').classList.add('hidden');
    if (alertSound) {
        alertSound.pause();
        alertSound.currentTime = 0;
    }
}

// Update vehicles list
function updateVehiclesList() {
    const container = document.getElementById('vehicles-container');
    document.getElementById('active-count').textContent = emergencyVehicles.length;
    
    if (emergencyVehicles.length === 0) {
        container.innerHTML = '<p class="no-vehicles">No active emergency vehicles nearby</p>';
        return;
    }
    
    container.innerHTML = emergencyVehicles.map(vehicle => {
        const distance = userLocation ? 
            calculateDistance(userLocation.lat, userLocation.lng, vehicle.lat, vehicle.lng) : 0;
        
        return `
            <div class="vehicle-card ${vehicle.type}">
                <div class="vehicle-info">
                    <div class="vehicle-icon">${vehicleIcons[vehicle.type]}</div>
                    <div class="vehicle-details">
                        <h4>${vehicle.type.toUpperCase()}</h4>
                        <p>ID: ${vehicle.id}</p>
                    </div>
                </div>
                <div class="vehicle-distance">${distance.toFixed(2)} km</div>
            </div>
        `;
    }).join('');
}

// Simulate emergency vehicles (for demo purposes)
function simulateEmergencyVehicles() {
    if (!userLocation) {
        setTimeout(simulateEmergencyVehicles, 1000);
        return;
    }
    
    clearEmergencyVehicles();
    
    // Create 2-3 random emergency vehicles nearby
    const types = ['ambulance', 'fire', 'police'];
    const count = Math.floor(Math.random() * 2) + 2;
    
    for (let i = 0; i < count; i++) {
        const vehicle = {
            id: `vehicle-${i + 1}`,
            type: types[Math.floor(Math.random() * types.length)],
            lat: userLocation.lat + (Math.random() - 0.5) * 0.05,
            lng: userLocation.lng + (Math.random() - 0.5) * 0.05,
            active: true
        };
        
        emergencyVehicles.push(vehicle);
        addEmergencyMarker(vehicle);
        
        // Simulate movement
        simulateVehicleMovement(vehicle);
    }
    
    updateVehiclesList();
}

// Simulate vehicle movement
function simulateVehicleMovement(vehicle) {
    setInterval(() => {
        if (!userLocation || isEmergencyMode) return;
        
        // Move vehicle slightly towards user
        const dx = (userLocation.lat - vehicle.lat) * 0.1;
        const dy = (userLocation.lng - vehicle.lng) * 0.1;
        
        vehicle.lat += dx + (Math.random() - 0.5) * 0.001;
        vehicle.lng += dy + (Math.random() - 0.5) * 0.001;
        
        updateEmergencyMarker(vehicle);
        updateVehiclesList();
        checkEmergencyProximity();
    }, 3000);
}

// Clear all emergency vehicles
function clearEmergencyVehicles() {
    emergencyVehicles.forEach(vehicle => {
        if (vehicle.marker) {
            map.removeLayer(vehicle.marker);
        }
    });
    emergencyVehicles = [];
    updateVehiclesList();
    hideEmergencyBanner();
}

// Initialize on page load
window.addEventListener('load', init);

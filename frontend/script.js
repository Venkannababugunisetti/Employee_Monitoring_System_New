// ================= CAMERA URLs =================
const CAMERA_URLS = [
    { name: "Cam 1", location: "purchase_cabin", url: "http://localhost:8000/video_feed/cam1" },
    { name: "Cam 2", location: "tenders_cabin", url: "http://localhost:8000/video_feed/cam2" },
    { name: "Cam 3", location: "office_entry", url: "http://localhost:8000/video_feed/cam3" },
    { name: "Cam 4", location: "server_entry", url: "http://localhost:8000/video_feed/cam4" },
    { name: "Cam 5", location: "front_office2", url: "http://localhost:8000/video_feed/cam5" },
    { name: "Cam 6", location: "front_office1", url: "http://localhost:8000/video_feed/cam6" },
];

const REPORTS_API = "http://localhost:8000/logs";

const videoContainer = document.getElementById('video-container');

// ---------------- Multiple view grid ----------------
function createVideoCardHTML(camera, index) {
    return `
        <div class="video-card">
            <div class="video-header">
                <span class="video-info">${camera.name}</span>
                <span class="video-location">${camera.location}</span>
            </div>
            <div class="video-wrapper">
                <img id="stream-${index}" class="video-player"
                     src="${camera.url}" alt="${camera.name} Live Stream">
            </div>
        </div>
    `;
}

function renderVideoGrid() {
    videoContainer.innerHTML = '';
    let htmlContent = '';
    CAMERA_URLS.forEach((camera, index) => {
        htmlContent += createVideoCardHTML(camera, index);
    });
    videoContainer.innerHTML = htmlContent;
    console.log('MJPEG streams rendered.');
}

// ---------------- Reports table ----------------
function renderReports() {
    fetch(REPORTS_API)
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById('reports-body');
            if (!tbody) return;
            tbody.innerHTML = '';

            const camEntries = Object.entries(data);
            if (camEntries.length === 0) {
                tbody.innerHTML = `
                    <tr><td colspan="5">No data collected yet</td></tr>
                `;
                return;
            }

            camEntries.forEach(([camId, desks]) => {
                Object.entries(desks).forEach(([deskName, entry]) => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td>${camId}</td>
                        <td>${entry.employee}</td>
                        <td>${entry.status}</td>
                        <td>${entry.working_hours.toFixed(2)}</td>
                        <td>${entry.not_working_hours.toFixed(2)}</td>
                    `;
                    tbody.appendChild(tr);
                });
            });
        })
        .catch(err => console.error("Failed to load reports:", err));
}

// ---------------- Init + navigation + zoom ----------------
document.addEventListener('DOMContentLoaded', () => {
    // initial multi view
    renderVideoGrid();

    // start/stop buttons
    const startButton = document.querySelector('.control-btn:not(.stop-btn)');
    const stopButton = document.querySelector('.control-btn.stop-btn');

    startButton.addEventListener('click', renderVideoGrid);

    stopButton.addEventListener('click', () => {
        const images = videoContainer.querySelectorAll('.video-player');
        images.forEach(img => (img.src = ''));
        console.log('All streams stopped.');
    });

    // view switching
    const navItems = document.querySelectorAll('.nav-item');
    const viewSections = document.querySelectorAll('.view-section');

    function switchView(targetViewId) {
        viewSections.forEach(section => {
            section.style.display = 'none';
        });
        const activeSection = document.getElementById(targetViewId);
        if (activeSection) {
            activeSection.style.display = 'block';
        }
    }

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = e.currentTarget.getAttribute('data-view');

            navItems.forEach(i => i.classList.remove('active'));
            e.currentTarget.classList.add('active');

            if (target === 'single') {
                switchView('single-view');
                scale = 1;
                translateX = 0;
                translateY = 0;
                applyTransform();
            } else if (target === 'reports') {
                switchView('reports-view');
                renderReports();
            } else {
                switchView('multiple-view');
            }
        });
    });

    // ------- Single view zoom / pan -------
    const streamImage = document.getElementById('single-stream');
    const zoomContainer = document.getElementById('zoom-container');

    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let isDragging = false;
    let startX = 0;
    let startY = 0;

    function applyTransform() {
        if (!zoomContainer || !streamImage) return;

        const containerWidth = zoomContainer.offsetWidth;
        const containerHeight = zoomContainer.offsetHeight;

        const maxTranslateX = containerWidth * (scale - 1);
        const maxTranslateY = containerHeight * (scale - 1);

        translateX = Math.max(Math.min(0, translateX), -maxTranslateX);
        translateY = Math.max(Math.min(0, translateY), -maxTranslateY);

        streamImage.style.transform =
            `translate(${translateX}px, ${translateY}px) scale(${scale})`;
    }

    if (zoomContainer && streamImage) {
        zoomContainer.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomSpeed = 0.1;
            const maxScale = 5;
            const minScale = 1;

            const delta = e.deltaY * -0.01;
            let newScale = scale + delta * zoomSpeed;
            newScale = Math.max(minScale, Math.min(maxScale, newScale));
            if (newScale === scale) return;

            const rect = zoomContainer.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const scaleRatio = newScale / scale;

            translateX = mouseX - (mouseX - translateX) * scaleRatio;
            translateY = mouseY - (mouseY - translateY) * scaleRatio;

            scale = newScale;
            applyTransform();
        });

        streamImage.addEventListener('mousedown', (e) => {
            if (scale > 1) {
                isDragging = true;
                streamImage.classList.add('dragging');
                startX = e.clientX;
                startY = e.clientY;
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            translateX += dx;
            translateY += dy;

            startX = e.clientX;
            startY = e.clientY;

            applyTransform();
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                streamImage.classList.remove('dragging');
                applyTransform();
            }
        });
    }

    // auto-refresh reports every 15s while reports tab is open
    setInterval(() => {
        const reportsView = document.getElementById('reports-view');
        if (reportsView && reportsView.style.display !== 'none') {
            renderReports();
        }
    }, 15000);
});

document.getElementById("camera-select").addEventListener("change", function () {
    let cam = this.value;

    // Change the stream URL dynamically
    document.getElementById("single-stream").src = `http://localhost:8000/video_feed/${cam}`;
});


const CAMERA_API = "http://localhost:8000/cameras";
const cameraSelect = document.getElementById("camera-select");

function loadCameraDropdown() {
    fetch(CAMERA_API)
        .then(res => res.json())
        .then(cameras => {
            cameraSelect.innerHTML = "";

            cameras.forEach(cam => {
                const option = document.createElement("option");
                option.value = cam.id;
                option.textContent = cam.name.replace("_", " ").toUpperCase();
                cameraSelect.appendChild(option);
            });
        })
        .catch(err => console.error("Camera list error:", err));
}

document.addEventListener("DOMContentLoaded", loadCameraDropdown);


cameraSelect.addEventListener("change", () => {
    const camId = cameraSelect.value;
    const streamImg = document.getElementById("single-stream");
    streamImg.src = `http://localhost:8000/video_feed/${camId}`;
});



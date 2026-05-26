// UNITYHELP VOLUNTEER PORTAL SCRIPTS

let assignedTasks = [];
let availablePool = [];
let eventsList = [];

document.addEventListener('DOMContentLoaded', () => {
    // Check Auth and load Profile
    fetchProfileAndStats();

    // Load Tasks & Job Pool
    loadTasksData();

    // Initialize Navigation Tabs
    initDashboardTabs((tabName) => {
        if (tabName === 'overview') {
            fetchProfileAndStats();
            loadTasksData();
        } else if (tabName === 'active-tasks' || tabName === 'task-pool') {
            loadTasksData();
        } else if (tabName === 'events') {
            loadEventsData();
        } else if (tabName === 'notifications') {
            loadNotifications();
        }
    });

    // Toggle Availability Switch
    const availToggle = document.getElementById('availToggle');
    if (availToggle) {
        availToggle.addEventListener('change', handleAvailabilityToggle);
    }

    // Setup Pickup proof upload previews
    setupProofUpload();

    // Setup QR verify image upload
    setupQrImageUpload();

    // Setup QR Verify Tab clicks
    setupQrVerifyTabs();

    // Submit Pickup confirm
    const pickupForm = document.getElementById('pickupForm');
    if (pickupForm) {
        pickupForm.addEventListener('submit', handlePickupSubmit);
    }

    // Instant Simulate scan click
    const btnSimScan = document.getElementById('btnSimulateInstantScan');
    if (btnSimScan) {
        btnSimScan.addEventListener('click', handleInstantQrSimulation);
    }

    // Notifications Mark Read trigger
    const btnMarkRead = document.getElementById('btnMarkAllRead');
    if (btnMarkRead) {
        btnMarkRead.addEventListener('click', markAllNotificationsRead);
    }
});

// 1. Fetch user profile, availability state, and reward stats
async function fetchProfileAndStats() {
    try {
        const response = await fetch('/api/volunteer/profile');
        if (response.ok) {
            const data = await response.json();
            document.getElementById('userName').textContent = data.name;
            
            // Set availability switch
            const toggle = document.getElementById('availToggle');
            const text = document.getElementById('availText');
            if (toggle && text) {
                toggle.checked = (data.availability === 1);
                text.textContent = (data.availability === 1) ? 'Active' : 'Inactive';
            }
            
            // Stats Widgets
            document.getElementById('statActiveDeliveries').textContent = data.active_deliveries;
            document.getElementById('statCompletedDeliveries').textContent = data.completed_deliveries;
            document.getElementById('statEventsJoined').textContent = data.events_joined;
            document.getElementById('statPoints').textContent = data.reward_points;
        } else {
            window.location.href = '/login';
        }
    } catch (err) {
        console.error('Error fetching volunteer stats:', err);
    }
}

// 2. Toggle Availability
async function handleAvailabilityToggle() {
    const toggle = document.getElementById('availToggle');
    const text = document.getElementById('availText');
    
    try {
        const response = await fetch('/api/volunteer/toggle-availability', { method: 'POST' });
        const data = await response.json();
        
        if (response.ok && data.success) {
            toggle.checked = (data.availability === 1);
            text.textContent = (data.availability === 1) ? 'Active' : 'Inactive';
            showToast(`Status set to ${text.textContent.toUpperCase()}`, 'success');
            loadTasksData(); // Refresh list (inactive hides available jobs)
        } else {
            toggle.checked = !toggle.checked; // Reset visually
            showToast('Failed to toggle status', 'error');
        }
    } catch (err) {
        console.error(err);
        toggle.checked = !toggle.checked; // Reset
        showToast('Connection error', 'error');
    }
}

// 3. Load tasks list & job pool
async function loadTasksData() {
    try {
        const response = await fetch('/api/volunteer/tasks');
        if (!response.ok) return;
        
        const data = await response.json();
        assignedTasks = data.assigned;
        availablePool = data.available;
        
        // Update assigned tab badge
        const badge = document.getElementById('taskBadge');
        if (badge) {
            if (assignedTasks.length > 0) {
                badge.textContent = assignedTasks.length;
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        }
        
        populateActiveTasks();
        populateJobPool();
        populateQuickSummary();
        
        loadNotificationsBadge();
    } catch (err) {
        console.error('Error loading tasks:', err);
    }
}

// 4. Populate assigned tasks
function populateActiveTasks() {
    const container = document.getElementById('activeTasksList');
    if (!container) return;
    
    if (assignedTasks.length === 0) {
        container.innerHTML = '<div class="glass-card text-center p-30 col-span-3 text-muted"><i class="fa-solid fa-truck f-s-30 m-b-10"></i><p>No active tasks assigned to you right now. Select a job in the <strong>Job Pool</strong> to accept one!</p></div>';
        return;
    }
    
    let html = '';
    assignedTasks.forEach(task => {
        const dateStr = new Date(task.created_at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
        const isPicked = task.status === 'Picked Up';
        const cardClass = isPicked ? 'picked' : '';
        const stepBadge = isPicked ? '<span class="status-pill pickedup">PICKED UP</span>' : '<span class="status-pill assigned">ASSIGNED</span>';
        
        let actionBtn = '';
        if (task.status === 'Volunteer Assigned') {
            actionBtn = `<button class="btn btn-primary btn-block" onclick="openPickupModal(${task.id})"><i class="fa-solid fa-truck-pickup"></i> Confirm Pickup Collection</button>`;
        } else if (task.status === 'Picked Up') {
            actionBtn = `<button class="btn btn-accent btn-block" onclick="openQrModal(${task.id})"><i class="fa-solid fa-qrcode"></i> Complete Delivery (QR Verification)</button>`;
        }
        
        html += `
            <div class="glass-card task-card ${cardClass}">
                <div>
                    <div class="task-card-header">
                        ${stepBadge}
                        <span class="small text-muted">${dateStr}</span>
                    </div>
                    <h3>${task.item_name}</h3>
                    <p class="small text-muted m-b-10">Qty: ${task.quantity} | Category: ${task.category}</p>
                    
                    <div class="task-address-box">
                        <div><i class="fa-solid fa-user-tag text-accent"></i> <strong>Donor:</strong> ${task.donor_name} (${task.donor_email})</div>
                        <div><i class="fa-solid fa-map-pin text-danger"></i> <strong>Pickup Address:</strong> ${task.address} (Zip: ${task.pincode})</div>
                    </div>
                    
                    <div class="task-address-box">
                        <div><i class="fa-solid fa-building text-primary"></i> <strong>Recipient NGO:</strong> ${task.ngo_name || 'System Matching'}</div>
                        <div><i class="fa-solid fa-location-dot text-primary"></i> <strong>NGO Address:</strong> ${task.ngo_address} (Zip: ${task.ngo_pincode})</div>
                        <div><i class="fa-solid fa-phone text-primary"></i> <strong>NGO Contact:</strong> ${task.ngo_contact}</div>
                    </div>
                </div>
                <div class="m-t-15">
                    ${actionBtn}
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// 5. Populate pool of available jobs
function populateJobPool() {
    const container = document.getElementById('taskPoolList');
    if (!container) return;
    
    // Check if volunteer is inactive
    const toggle = document.getElementById('availToggle');
    if (toggle && !toggle.checked) {
        container.innerHTML = '<div class="glass-card text-center p-30 col-span-3 text-muted"><i class="fa-solid fa-circle-exclamation text-warning f-s-30 m-b-10"></i><p>You must toggle your availability status to <strong>ACTIVE</strong> in the sidebar to accept jobs from the pool.</p></div>';
        return;
    }
    
    if (availablePool.length === 0) {
        container.innerHTML = '<div class="glass-card text-center p-30 col-span-3 text-muted"><i class="fa-solid fa-hourglass-empty f-s-30 m-b-10"></i><p>No available jobs in the pool right now. NGOs are matching listings.</p></div>';
        return;
    }
    
    let html = '';
    availablePool.forEach(task => {
        const dateStr = new Date(task.created_at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
        const emergencyBadge = task.emergency_flag ? '<span class="badge-urgent">EMERGENCY</span>' : '';
        
        html += `
            <div class="glass-card task-card" style="border-top-color: var(--accent);">
                <div>
                    <div class="task-card-header">
                        <span class="status-pill accepted">AVAILABLE RUN</span>
                        ${emergencyBadge}
                    </div>
                    <h3>${task.item_name}</h3>
                    <p class="small text-muted m-b-10">Qty: ${task.quantity} | Category: ${task.category} | Created: ${dateStr}</p>
                    
                    <div class="task-address-box">
                        <div><i class="fa-solid fa-map text-accent"></i> <strong>Pickup Location:</strong> Pincode ${task.pincode}</div>
                        <div><i class="fa-solid fa-building text-primary"></i> <strong>Recipient NGO:</strong> ${task.ngo_name || 'System Matching'}</div>
                        <div><i class="fa-solid fa-location-dot text-primary"></i> <strong>NGO Location:</strong> Pincode ${task.ngo_pincode}</div>
                    </div>
                </div>
                <div class="m-t-15">
                    <button class="btn btn-accent btn-block" onclick="acceptTask(${task.id})"><i class="fa-solid fa-clipboard-check"></i> Accept Job Run</button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// 6. Populate Overview Tab summary
function populateQuickSummary() {
    const summary = document.getElementById('quickTaskSummary');
    if (!summary) return;
    
    if (assignedTasks.length === 0) {
        summary.innerHTML = `
            <div class="text-center p-20 text-muted">
                <i class="fa-solid fa-face-smile f-s-30 m-b-10"></i>
                <p>All clean! You have no assigned delivery tasks. Go to <strong>Job Pool</strong> tab to accept one.</p>
            </div>
        `;
        return;
    }
    
    // Show next delivery task
    const nextTask = assignedTasks[0];
    const isPicked = nextTask.status === 'Picked Up';
    const statusText = isPicked ? 'Deliver to NGO' : 'Collect from Donor';
    const statusClass = isPicked ? 'delivered' : 'pending';
    
    summary.innerHTML = `
        <div class="quick-task-card p-10">
            <div class="justify-space-between m-b-10">
                <h4 class="text-gradient">${nextTask.item_name}</h4>
                <span class="status-pill ${statusClass}">${statusText}</span>
            </div>
            <p class="small text-secondary m-b-10">Quantity: ${nextTask.quantity} | Category: ${nextTask.category}</p>
            
            <div class="timeline-quick m-t-15" style="display:flex; flex-direction:column; gap:8px; font-size:0.85rem;">
                <div><i class="fa-solid fa-house-user text-accent" style="width:20px;"></i> <strong>Pickup:</strong> ${nextTask.address} (Zip: ${nextTask.pincode})</div>
                <div><i class="fa-solid fa-building-ngo text-primary" style="width:20px;"></i> <strong>Delivery NGO:</strong> ${nextTask.ngo_name} (${nextTask.ngo_address})</div>
            </div>
            
            <div class="m-t-20">
                <button class="btn btn-primary btn-sm" onclick="switchTab('active-tasks')"><i class="fa-solid fa-arrow-right"></i> Open Delivery controls</button>
            </div>
        </div>
    `;
}

// Accept Job from pool
async function acceptTask(id) {
    try {
        const response = await fetch(`/api/volunteer/tasks/${id}/accept`, {
            method: 'POST'
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Job run accepted successfully! Check "Active Tasks".', 'success');
            loadTasksData();
            fetchProfileAndStats();
        } else {
            showToast(result.error || 'Failed to accept task', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection error', 'error');
    }
}

// 7. Pickup Proof Upload Modal Handling
function openPickupModal(id) {
    document.getElementById('pickupDonationId').value = id;
    document.getElementById('pickupModal').classList.remove('d-none');
}

function closePickupModal() {
    document.getElementById('pickupModal').classList.add('d-none');
    document.getElementById('pickupForm').reset();
    document.getElementById('proofPreviewContainer').classList.add('d-none');
    document.getElementById('proofUploadArea').classList.remove('d-none');
}

function setupProofUpload() {
    const uploadArea = document.getElementById('proofUploadArea');
    const fileInput = document.getElementById('proofImage');
    const previewContainer = document.getElementById('proofPreviewContainer');
    const previewImage = document.getElementById('proofImagePreview');
    const btnRemove = document.getElementById('btnRemoveProof');
    
    if (!uploadArea) return;
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            if (file.type.match('image.*')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    previewImage.src = e.target.result;
                    uploadArea.classList.add('d-none');
                    previewContainer.classList.remove('d-none');
                };
                reader.readAsDataURL(file);
            } else {
                showToast('Please select a valid image file', 'warning');
            }
        }
    });
    
    btnRemove.addEventListener('click', () => {
        fileInput.value = '';
        previewContainer.classList.add('d-none');
        uploadArea.classList.remove('d-none');
        previewImage.src = '';
    });
}

async function handlePickupSubmit(e) {
    e.preventDefault();
    const donationId = document.getElementById('pickupDonationId').value;
    const form = document.getElementById('pickupForm');
    const formData = new FormData(form);
    formData.append('status', 'Picked Up');
    
    try {
        const response = await fetch(`/api/volunteer/tasks/${donationId}/update-status`, {
            method: 'POST',
            body: formData
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Item successfully picked up! Head to NGO for delivery.', 'success');
            closePickupModal();
            loadTasksData();
            fetchProfileAndStats();
        } else {
            showToast(result.error || 'Failed to update status', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection error', 'error');
    }
}

// 8. QR Verification Modal Handling
function openQrModal(id) {
    document.getElementById('qrDonationId').value = id;
    document.getElementById('qrModal').classList.remove('d-none');
    
    // Clear feedback
    const fb = document.getElementById('qrFeedback');
    fb.classList.add('d-none');
    fb.textContent = '';
    
    // Default to upload tab
    document.getElementById('btnTabUpload').click();
}

function closeQrModal() {
    document.getElementById('qrModal').classList.add('d-none');
    document.getElementById('qrImageFile').value = '';
}

function setupQrVerifyTabs() {
    const btnUpload = document.getElementById('btnTabUpload');
    const btnInstant = document.getElementById('btnTabInstant');
    const contentUpload = document.getElementById('qrTabContentUpload');
    const contentInstant = document.getElementById('qrTabContentInstant');
    
    if (!btnUpload) return;
    
    btnUpload.addEventListener('click', () => {
        btnUpload.classList.add('active');
        btnInstant.classList.remove('active');
        contentUpload.classList.remove('d-none');
        contentInstant.classList.add('d-none');
    });
    
    btnInstant.addEventListener('click', () => {
        btnInstant.classList.add('active');
        btnUpload.classList.remove('active');
        contentInstant.classList.remove('d-none');
        contentUpload.classList.add('d-none');
    });
}

// Setup QR Code image decoder (Using canvas and jsQR CDN)
function setupQrImageUpload() {
    const area = document.getElementById('qrUploadArea');
    const input = document.getElementById('qrImageFile');
    
    if (!area) return;
    
    area.addEventListener('click', () => input.click());
    
    input.addEventListener('change', () => {
        if (input.files.length > 0) {
            decodeUploadedQr(input.files[0]);
        }
    });
}

function decodeUploadedQr(file) {
    const feedback = document.getElementById('qrFeedback');
    feedback.textContent = 'Processing QR code image...';
    feedback.className = 'alert alert-info m-t-15';
    feedback.classList.remove('d-none');
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            // Draw image to dummy canvas to extract raw ImageData
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0, img.width, img.height);
            
            try {
                const imageData = ctx.getImageData(0, 0, img.width, img.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height);
                
                if (code) {
                    feedback.textContent = 'QR Code decoded successfully! Submitting confirmation...';
                    feedback.className = 'alert alert-success m-t-15';
                    verifyQrCodeToken(code.data);
                } else {
                    feedback.textContent = 'Unable to detect a QR code. Make sure the image is clear and try again.';
                    feedback.className = 'alert alert-danger m-t-15';
                }
            } catch (err) {
                console.error(err);
                feedback.textContent = 'Decoding error: Failed to parse pixel data.';
                feedback.className = 'alert alert-danger m-t-15';
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// POST token to verify endpoint
async function verifyQrCodeToken(token) {
    const donationId = document.getElementById('qrDonationId').value;
    const feedback = document.getElementById('qrFeedback');
    
    try {
        const response = await fetch(`/api/donations/${donationId}/verify-qr`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: token })
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            feedback.textContent = 'Delivery completed! 100 Reward Points added.';
            feedback.className = 'alert alert-success m-t-15';
            showToast('Delivery completed successfully! +100 Points.', 'success');
            
            setTimeout(() => {
                closeQrModal();
                loadTasksData();
                fetchProfileAndStats();
            }, 1500);
        } else {
            feedback.textContent = result.error || 'Verification failed.';
            feedback.className = 'alert alert-danger m-t-15';
            showToast(result.error || 'Verification failed', 'error');
        }
    } catch (err) {
        console.error(err);
        feedback.textContent = 'Server connection error.';
        feedback.className = 'alert alert-danger m-t-15';
    }
}

// Mock QR instant click verification
function handleInstantQrSimulation() {
    const donationId = document.getElementById('qrDonationId').value;
    const token = `VERIFY_DONATION_DELIVERY:${donationId}`;
    
    const feedback = document.getElementById('qrFeedback');
    feedback.textContent = 'Simulating scan and transmitting token...';
    feedback.className = 'alert alert-info m-t-15';
    feedback.classList.remove('d-none');
    
    setTimeout(() => {
        verifyQrCodeToken(token);
    }, 500);
}

// 9. Load NGO Campaigns events
async function loadEventsData() {
    const container = document.getElementById('eventsContainer');
    if (!container) return;
    
    try {
        const response = await fetch('/api/volunteer/events');
        if (!response.ok) return;
        
        const data = await response.json();
        eventsList = data.events;
        
        if (eventsList.length === 0) {
            container.innerHTML = '<div class="glass-card text-center p-30 col-span-3 text-muted"><p>No volunteer campaigns scheduled right now.</p></div>';
            return;
        }
        
        let html = '';
        eventsList.forEach(event => {
            const dateStr = new Date(event.date).toLocaleDateString(undefined, {weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'});
            
            let btnAction = `<button class="btn btn-primary" onclick="joinEvent(${event.id})"><i class="fa-solid fa-user-plus"></i> Register for Drive</button>`;
            if (event.joined) {
                btnAction = `<span class="status-pill delivered"><i class="fa-solid fa-circle-check"></i> REGISTERED</span>`;
            }
            
            html += `
                <div class="glass-card event-card">
                    <div>
                        <h3>${event.title}</h3>
                        <p>${event.description}</p>
                        
                        <div class="event-meta">
                            <div><i class="fa-solid fa-clock text-accent" style="width:20px;"></i> <strong>Date:</strong> ${dateStr}</div>
                            <div><i class="fa-solid fa-map-location-dot text-primary" style="width:20px;"></i> <strong>Location:</strong> ${event.location}</div>
                        </div>
                    </div>
                    <div class="justify-space-between border-top-glass p-t-15 m-t-15">
                        <span class="text-gold"><i class="fa-solid fa-coins"></i> +50 Points</span>
                        ${btnAction}
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    } catch (err) {
        console.error('Error loading events:', err);
    }
}

// Join NGO Event Drive
async function joinEvent(id) {
    try {
        const response = await fetch(`/api/volunteer/events/${id}/join`, {
            method: 'POST'
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Registered for drive! +50 Points.', 'success');
            loadEventsData();
            fetchProfileAndStats();
        } else {
            showToast(result.error || 'Failed to join event', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection error', 'error');
    }
}

// 10. Notification Center (Alerts Tab)
async function loadNotifications() {
    const list = document.getElementById('notificationList');
    if (!list) return;
    
    try {
        const response = await fetch('/api/notifications');
        if (!response.ok) return;
        
        const data = await response.json();
        const notes = data.notifications;
        
        if (notes.length === 0) {
            list.innerHTML = '<li class="text-center p-20 text-muted">No notifications in history.</li>';
            return;
        }
        
        let html = '';
        notes.forEach(n => {
            const timeStr = new Date(n.created_at).toLocaleString();
            let iconClass = 'fa-circle-info bg-indigo';
            if (n.type === 'success') iconClass = 'fa-circle-check bg-success';
            if (n.type === 'warning') iconClass = 'fa-triangle-exclamation bg-warning';
            if (n.type === 'emergency') iconClass = 'fa-circle-exclamation bg-danger';
            
            const isUnread = n.is_read == 0 ? 'unread-style' : '';
            
            html += `
                <li class="${isUnread}">
                    <div class="notification-icon ${iconClass}">
                        <i class="fa-solid"></i>
                    </div>
                    <div class="notification-body">
                        <p>${n.message}</p>
                        <div class="notification-time">${timeStr}</div>
                    </div>
                </li>
            `;
        });
        list.innerHTML = html;
        
    } catch (err) {
        console.error(err);
    }
}

async function loadNotificationsBadge() {
    try {
        const response = await fetch('/api/notifications');
        if (!response.ok) return;
        const data = await response.json();
        const unreadCount = data.notifications.filter(n => n.is_read == 0).length;
        
        const badge = document.getElementById('noteBadge');
        if (badge) {
            if (unreadCount > 0) {
                badge.textContent = unreadCount;
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        }
    } catch (err) {
        console.error(err);
    }
}

async function markAllNotificationsRead() {
    try {
        const response = await fetch('/api/notifications/read', { method: 'POST' });
        if (response.ok) {
            showToast('All notifications marked as read', 'success');
            loadNotifications();
            loadNotificationsBadge();
        }
    } catch (err) {
        console.error(err);
    }
}

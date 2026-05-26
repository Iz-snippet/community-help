// UNITYHELP DONOR PORTAL SCRIPTS

let donationsData = [];
let recommendedNgos = [];

document.addEventListener('DOMContentLoaded', () => {
    // Check Auth and Get Profile Info
    fetchProfile();
    
    // Load Dashboard Data
    loadDashboardData();
    
    // Initialize Navigation tabs
    initDashboardTabs((tabName) => {
        if (tabName === 'overview' || tabName === 'history') {
            loadDashboardData();
        } else if (tabName === 'notifications') {
            loadNotifications();
        }
    });

    // Image Upload Handling
    setupImageUpload();

    // Recommendation listener triggers
    const categorySelect = document.getElementById('category');
    const pincodeInput = document.getElementById('pincode');
    
    [categorySelect, pincodeInput].forEach(elem => {
        elem.addEventListener('change', fetchRecommendations);
        elem.addEventListener('keyup', fetchRecommendations);
    });

    // Handle Donation Form Submit
    const donationForm = document.getElementById('donationForm');
    donationForm.addEventListener('submit', handleDonationSubmit);

    // Notifications Mark Read trigger
    const btnMarkRead = document.getElementById('btnMarkAllRead');
    if (btnMarkRead) {
        btnMarkRead.addEventListener('click', markAllNotificationsRead);
    }
});

// 1. Fetch user session profile
async function fetchProfile() {
    try {
        const response = await fetch('/api/auth/me');
        if (response.ok) {
            const data = await response.json();
            document.getElementById('userName').textContent = data.name;
        } else {
            window.location.href = '/login';
        }
    } catch (err) {
        console.error('Error fetching profile:', err);
    }
}

// 2. Fetch donations, update statistics widgets and lists
async function loadDashboardData() {
    try {
        const response = await fetch('/api/donor/donations');
        if (!response.ok) return;
        
        const data = await response.json();
        donationsData = data.donations;
        
        // Update Widgets
        document.getElementById('statTotal').textContent = data.stats.total;
        document.getElementById('statPending').textContent = data.stats.pending;
        document.getElementById('statAccepted').textContent = data.stats.accepted;
        document.getElementById('statCompleted').textContent = data.stats.completed;
        
        // Populate Lists
        populateRecentDonations();
        populateHistoryDonations();
        
        // Populate Achievements
        populateBadges(data.badges);
        
        // Auto-load notifications badge count
        loadNotificationsBadge();
    } catch (err) {
        console.error('Error loading dashboard data:', err);
    }
}

// 3. Populate Recent Table (Overview Tab)
function populateRecentDonations() {
    const tableBody = document.getElementById('recentDonationsTable');
    if (!tableBody) return;
    
    if (donationsData.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No donations created yet. Go to <strong>New Donation</strong> to start.</td></tr>';
        return;
    }
    
    // Take the 5 most recent
    const recents = donationsData.slice(0, 5);
    let html = '';
    
    recents.forEach(d => {
        const dateStr = new Date(d.created_at).toLocaleDateString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});
        const statusClass = getStatusClass(d.status);
        const emergencyLabel = d.emergency_flag ? '<span class="badge-urgent m-l-10">URGENT</span>' : '';
        
        html += `
            <tr style="cursor: pointer;" onclick="loadTracker(${d.id})">
                <td><strong>${d.item_name}</strong>${emergencyLabel}</td>
                <td><span class="category-badge ${d.category.lower()}">${d.category}</span></td>
                <td>${d.quantity}</td>
                <td><span class="status-pill ${statusClass}">${d.status}</span></td>
                <td>${dateStr}</td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); loadTracker(${d.id})"><i class="fa-solid fa-location-crosshairs"></i> Track</button>
                </td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

// 4. Populate Full Table (History Tab)
function populateHistoryDonations() {
    const tableBody = document.getElementById('historyDonationsTable');
    const searchVal = document.getElementById('searchItem').value.toLowerCase();
    const filterStatus = document.getElementById('filterStatus').value;
    
    if (!tableBody) return;
    
    // Setup Search & Filter event listeners once
    if (!tableBody.dataset.listenersInitialized) {
        document.getElementById('searchItem').addEventListener('input', populateHistoryDonations);
        document.getElementById('filterStatus').addEventListener('change', populateHistoryDonations);
        tableBody.dataset.listenersInitialized = true;
    }
    
    // Filter
    let filtered = donationsData;
    if (filterStatus !== 'All') {
        filtered = filtered.filter(d => d.status === filterStatus);
    }
    if (searchVal.trim() !== '') {
        filtered = filtered.filter(d => d.item_name.toLowerCase().includes(searchVal));
    }
    
    if (filtered.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No matching donations found.</td></tr>';
        return;
    }
    
    let html = '';
    filtered.forEach(d => {
        const ngoName = d.ngo_name || '<em class="text-muted">Awaiting Approval</em>';
        const volName = d.volunteer_name || '<em class="text-muted">None Assigned</em>';
        const statusClass = getStatusClass(d.status);
        
        let actionBtn = `<button class="btn btn-secondary btn-sm" onclick="loadTracker(${d.id}); switchTab('overview');"><i class="fa-solid fa-location-crosshairs"></i> Track</button>`;
        if (d.status === 'Delivered' || d.status === 'Rejected') {
            actionBtn += ` <button class="btn btn-accent btn-sm" onclick="repostDonation(${d.id})"><i class="fa-solid fa-arrows-rotate"></i> Repost</button>`;
        }
        
        html += `
            <tr>
                <td><strong>${d.item_name}</strong> ${d.emergency_flag ? '⚠️' : ''}</td>
                <td><span class="category-badge ${d.category.lower()}">${d.category}</span></td>
                <td>${d.quantity}</td>
                <td>${ngoName}</td>
                <td>${volName}</td>
                <td><span class="status-pill ${statusClass}">${d.status}</span></td>
                <td><div class="justify-space-between" style="gap:5px;">${actionBtn}</div></td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

// 5. Populate Badges
function populateBadges(badges) {
    const container = document.getElementById('badgesContainer');
    if (!container) return;
    
    if (!badges || badges.length === 0) {
        container.innerHTML = '<div class="glass-card text-center p-30 col-span-3 text-muted"><i class="fa-solid fa-award f-s-30 m-b-10"></i><p>No badges unlocked yet. Complete deliveries and contributions to unlock badges!</p></div>';
        return;
    }
    
    let html = '';
    badges.forEach(b => {
        html += `
            <div class="glass-card badge-card animate-hover" style="border-color: rgba(255, 255, 255, 0.1);">
                <div class="badge-icon-box ${b.color}">
                    <i class="fa-solid ${b.icon}"></i>
                </div>
                <div>
                    <h4>${b.name}</h4>
                    <p>${b.desc}</p>
                    <span class="user-role-badge">UNLOCKED</span>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

// Helper: switch to tab
function switchTab(tabName) {
    const tabTrigger = document.querySelector(`.sidebar-menu li[data-tab="${tabName}"]`);
    if (tabTrigger) {
        tabTrigger.click();
    }
}

// Helper: Status to CSS Class mapping
function getStatusClass(status) {
    switch (status) {
        case 'Pending Review': return 'pending';
        case 'Accepted': return 'accepted';
        case 'Volunteer Assigned': return 'assigned';
        case 'Picked Up': return 'pickedup';
        case 'Delivered': return 'delivered';
        case 'Rejected': return 'rejected';
        default: return '';
    }
}

// 6. Timeline status tracking
function loadTracker(donationId) {
    const donation = donationsData.find(d => d.id === donationId);
    if (!donation) return;
    
    document.getElementById('noTrackerMsg').classList.add('d-none');
    document.getElementById('trackerDetails').classList.remove('d-none');
    
    document.getElementById('trackerItemName').textContent = `Item: ${donation.item_name}`;
    document.getElementById('trackerCategory').textContent = donation.category;
    document.getElementById('trackerQty').textContent = donation.quantity;
    
    // Calculate progress and highlight steps
    const status = donation.status;
    const progress = document.getElementById('trackerProgress');
    
    // Reset steps
    const steps = ['step-pending', 'step-accepted', 'step-assigned', 'step-pickedup', 'step-delivered'];
    steps.forEach(s => {
        const el = document.getElementById(s);
        if (el) el.className = 'timeline-step';
    });
    
    // Rejection UI Override
    if (status === 'Rejected') {
        progress.style.width = '100%';
        progress.style.background = 'var(--danger)';
        const pendingStep = document.getElementById('step-pending');
        if (pendingStep) pendingStep.classList.add('completed');
        
        // Make delivery show rejected
        const deliverStep = document.getElementById('step-delivered');
        if (deliverStep) {
            deliverStep.classList.add('active');
            deliverStep.querySelector('h5').textContent = 'Rejected';
            deliverStep.querySelector('p').textContent = `Reason: ${donation.rejection_reason || 'Not matched'}`;
            deliverStep.querySelector('.step-dot').innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
        }
        document.getElementById('trackerDeliveryActions').classList.add('d-none');
        return;
    }
    
    progress.style.background = 'linear-gradient(90deg, var(--primary) 0%, var(--accent) 100%)';
    
    if (status === 'Pending Review') {
        progress.style.width = '10%';
        setStepState('step-pending', 'active');
        document.getElementById('trackerDeliveryActions').classList.add('d-none');
    } 
    else if (status === 'Accepted') {
        progress.style.width = '35%';
        setStepState('step-pending', 'completed');
        setStepState('step-accepted', 'active');
        document.getElementById('trackerDeliveryActions').classList.add('d-none');
    } 
    else if (status === 'Volunteer Assigned') {
        progress.style.width = '60%';
        setStepState('step-pending', 'completed');
        setStepState('step-accepted', 'completed');
        setStepState('step-assigned', 'active');
        showDriverQr(donation);
    } 
    else if (status === 'Picked Up') {
        progress.style.width = '80%';
        setStepState('step-pending', 'completed');
        setStepState('step-accepted', 'completed');
        setStepState('step-assigned', 'completed');
        setStepState('step-pickedup', 'active');
        showDriverQr(donation);
    } 
    else if (status === 'Delivered') {
        progress.style.width = '100%';
        setStepState('step-pending', 'completed');
        setStepState('step-accepted', 'completed');
        setStepState('step-assigned', 'completed');
        setStepState('step-pickedup', 'completed');
        setStepState('step-delivered', 'completed');
        
        // Delivered - hide QR download
        document.getElementById('trackerDeliveryActions').classList.add('d-none');
    }
    
    // Smooth scroll page to tracker if selecting from table
    document.getElementById('liveTrackerContainer').scrollIntoView({ behavior: 'smooth' });
}

function setStepState(stepId, state) {
    const el = document.getElementById(stepId);
    if (el) el.classList.add(state);
}

function showDriverQr(donation) {
    const actionArea = document.getElementById('trackerDeliveryActions');
    actionArea.classList.remove('d-none');
    
    document.getElementById('trackerVolName').textContent = donation.volunteer_name || 'Assigned Driver';
    document.getElementById('trackerVolInfo').innerHTML = `Driver <strong>${donation.volunteer_name}</strong> is executing pickup.`;
    
    const qrUrl = `/api/donations/${donation.id}/qr`;
    document.getElementById('trackerQrImg').src = qrUrl;
    document.getElementById('trackerQrDownload').href = qrUrl;
}

// 7. Repost a Completed/Rejected Donation
async function repostDonation(id) {
    try {
        const response = await fetch(`/api/donor/donations/${id}/repost`, {
            method: 'POST'
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Donation successfully reposted! Status set to pending.', 'success');
            loadDashboardData();
        } else {
            showToast(result.error || 'Reposting failed', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection error', 'error');
    }
}

// 8. Image Upload Handling (Drag & Drop + Input Preview)
function setupImageUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('itemImage');
    const previewContainer = document.getElementById('previewContainer');
    const imagePreview = document.getElementById('imagePreview');
    const btnRemove = document.getElementById('btnRemoveImage');
    
    if (!uploadArea) return;
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = 'var(--primary)';
        uploadArea.style.background = 'rgba(139, 92, 246, 0.08)';
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.borderColor = 'var(--border-color)';
        uploadArea.style.background = 'rgba(255, 255, 255, 0.02)';
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = 'var(--border-color)';
        uploadArea.style.background = 'rgba(255, 255, 255, 0.02)';
        
        if (e.dataTransfer.files.length > 0) {
            fileInput.files = e.dataTransfer.files;
            triggerImagePreview(e.dataTransfer.files[0]);
        }
    });
    
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            triggerImagePreview(fileInput.files[0]);
        }
    });
    
    btnRemove.addEventListener('click', () => {
        fileInput.value = '';
        previewContainer.classList.add('d-none');
        uploadArea.classList.remove('d-none');
        imagePreview.src = '';
    });
    
    function triggerImagePreview(file) {
        if (file.type.match('image.*')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                imagePreview.src = e.target.result;
                uploadArea.classList.add('d-none');
                previewContainer.classList.remove('d-none');
            };
            reader.readAsDataURL(file);
        } else {
            showToast('Please select a valid image file (PNG, JPG, GIF)', 'warning');
        }
    }
}

// 9. NGO Recommendations (Dynamic searching)
async function fetchRecommendations() {
    const category = document.getElementById('category').value;
    const pincode = document.getElementById('pincode').value;
    const recPanel = document.getElementById('ngoRecommendationList');
    
    if (!recPanel) return;
    
    if (!category || pincode.trim().length < 3) {
        // Not enough data yet
        return;
    }
    
    try {
        const response = await fetch(`/api/donor/recommend-ngos?pincode=${pincode}&category=${category}`);
        if (!response.ok) return;
        
        const data = await response.json();
        recommendedNgos = data.ngos;
        
        if (recommendedNgos.length === 0) {
            recPanel.innerHTML = '<div class="text-center p-20 text-muted"><i class="fa-solid fa-hourglass-empty m-b-10"></i><p>No matching NGOs found. Keep typing or select "System Auto-Assign".</p></div>';
            return;
        }
        
        let html = '';
        recommendedNgos.forEach(ngo => {
            const scoreLabel = ngo.pincode_match && ngo.category_match ? 'Perfect Match' : (ngo.pincode_match ? 'Pincode Match' : 'Category Match');
            const cardSelectedClass = document.getElementById('selectedNgoId').value == ngo.id ? 'selected' : '';
            
            html += `
                <div class="ngo-rec-card ${cardSelectedClass}" onclick="selectRecommendedNgo(${ngo.id}, '${ngo.ngo_name}')">
                    <div class="ngo-rec-header">
                        <h5>${ngo.ngo_name}</h5>
                        <span class="ngo-score-badge">${scoreLabel}</span>
                    </div>
                    <div class="ngo-rec-details">
                        <p><i class="fa-solid fa-map-location-dot small"></i> ${ngo.address}</p>
                        <p><i class="fa-solid fa-phone small"></i> ${ngo.contact}</p>
                        <p class="small text-muted">Supports: ${ngo.category}</p>
                    </div>
                </div>
            `;
        });
        recPanel.innerHTML = html;
        
    } catch (err) {
        console.error('Error fetching recommendations:', err);
    }
}

// Select recommended NGO in card
function selectRecommendedNgo(id, name) {
    const field = document.getElementById('selectedNgoId');
    const badge = document.getElementById('selectedNgoBadge');
    
    // Toggle
    if (field.value == id) {
        // Deselect
        clearSelectedNgo();
    } else {
        // Select
        field.value = id;
        
        // Highlight card visually
        document.querySelectorAll('.ngo-rec-card').forEach(card => card.classList.remove('selected'));
        // Find clicked card (it triggers redraw, or we can add class directly)
        fetchRecommendations(); // Quick update
        
        // Show selection indicator
        showToast(`Linked recommendation: ${name}`, 'info');
    }
}

function clearSelectedNgo() {
    document.getElementById('selectedNgoId').value = '';
    // Redraw recommendations to clear selection style
    fetchRecommendations();
}

// 10. Submit Donation Request
async function handleDonationSubmit(e) {
    e.preventDefault();
    
    const form = document.getElementById('donationForm');
    const formData = new FormData(form);
    
    try {
        const response = await fetch('/api/donor/donations', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Donation request posted successfully!', 'success');
            
            // Reset form, reset image upload preview
            form.reset();
            const btnRemove = document.getElementById('btnRemoveImage');
            if (btnRemove) btnRemove.click();
            clearSelectedNgo();
            
            // Reload dashboard data
            loadDashboardData();
            
            // Switch to overview dashboard tab
            switchTab('overview');
        } else {
            showToast(result.error || 'Submission failed', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server connection error', 'error');
    }
}

// 11. Notification Center (Alerts Tab)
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

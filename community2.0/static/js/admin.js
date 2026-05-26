// UNITYHELP ADMINISTRATIVE PORTAL CONSOLE SCRIPTS

let allDonations = [];
let allVolunteers = [];
let allNgos = [];
let allEvents = [];
let selectedNgoIdForApproval = null;

document.addEventListener('DOMContentLoaded', () => {
    // Check session auth on load
    fetchAdminAuth();

    // Load initial console data
    loadConsoleStats();
    loadNgosData();
    loadEventsData();

    // Initialize Navigation Tabs
    initDashboardTabs((tabName) => {
        if (tabName === 'overview') {
            loadConsoleStats();
        } else if (tabName === 'donations') {
            loadConsoleStats();
            loadNgosData(); // Pre-load NGOs for matching recommendations
        } else if (tabName === 'volunteers') {
            loadVolunteersData();
        } else if (tabName === 'ngos') {
            loadNgosData();
        } else if (tabName === 'events') {
            loadEventsData();
        }
    });

    // Approval Modal button triggers
    const btnApprove = document.getElementById('btnApproveDonation');
    if (btnApprove) btnApprove.addEventListener('click', handleApproveSubmit);
    
    const btnConfirmReject = document.getElementById('btnConfirmReject');
    if (btnConfirmReject) btnConfirmReject.addEventListener('click', handleRejectSubmit);

    // NGO Form submit (CRUD Create/Update)
    const ngoForm = document.getElementById('ngoForm');
    if (ngoForm) ngoForm.addEventListener('submit', handleNgoSubmit);

    // Event Form submit (CRUD Create/Update)
    const eventForm = document.getElementById('eventForm');
    if (eventForm) eventForm.addEventListener('submit', handleEventSubmit);
});

// 1. Verify Admin session
async function fetchAdminAuth() {
    try {
        const response = await fetch('/api/auth/me');
        if (response.ok) {
            const data = await response.json();
            if (data.role !== 'admin') {
                window.location.href = '/login';
            }
        } else {
            window.location.href = '/login';
        }
    } catch (err) {
        console.error(err);
    }
}

// 2. Fetch all donations, update widgets, lifecycle tracker and approval table
async function loadConsoleStats() {
    try {
        const response = await fetch('/api/admin/donations');
        if (!response.ok) return;
        
        const data = await response.json();
        allDonations = data.donations;
        
        // Calculate statistics
        const total = allDonations.length;
        const pending = allDonations.filter(d => d.status === 'Pending Review').length;
        const active = allDonations.filter(d => ['Accepted', 'Volunteer Assigned', 'Picked Up'].includes(d.status)).length;
        const completed = allDonations.filter(d => d.status === 'Delivered').length;
        
        // Update Widgets
        document.getElementById('statTotalDonations').textContent = total;
        document.getElementById('statPendingApproval').textContent = pending;
        document.getElementById('statActiveDeliveries').textContent = active;
        document.getElementById('statCompletedDeliveries').textContent = completed;
        
        // Update Side nav badge review count
        const badge = document.getElementById('donationReviewBadge');
        if (badge) {
            if (pending > 0) {
                badge.textContent = pending;
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        }
        
        populateLifecycleMonitor();
        populateAdminDonationsTable();
    } catch (err) {
        console.error('Error loading console stats:', err);
    }
}

// 3. Populate Lifecycle Tracker Monitoring (Overview Tab)
function populateLifecycleMonitor() {
    const tableBody = document.getElementById('lifecycleTable');
    if (!tableBody) return;
    
    if (allDonations.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No donations registered in the system yet.</td></tr>';
        return;
    }
    
    let html = '';
    allDonations.forEach(d => {
        const donorInfo = `${d.donor_name} (Zip: ${d.pincode})`;
        const ngoName = d.ngo_name || '<em class="text-muted">Unlinked</em>';
        const volName = d.volunteer_name || '<em class="text-muted">Unassigned</em>';
        const statusClass = getStatusClass(d.status);
        const priorityLabel = d.emergency_flag ? '<strong class="text-danger animate-pulse"><i class="fa-solid fa-triangle-exclamation"></i> HIGH</strong>' : '<span class="text-muted">Normal</span>';
        
        html += `
            <tr>
                <td><strong>${d.item_name}</strong></td>
                <td>${donorInfo}</td>
                <td>${ngoName}</td>
                <td>${volName}</td>
                <td><span class="status-pill ${statusClass}">${d.status}</span></td>
                <td>${priorityLabel}</td>
            </tr>
        `;
    });
    tableBody.innerHTML = html;
}

// 4. Populate Manage Donations Table
function populateAdminDonationsTable() {
    const tableBody = document.getElementById('adminDonationsTable');
    if (!tableBody) return;
    
    if (allDonations.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">No donations found.</td></tr>';
        return;
    }
    
    let html = '';
    allDonations.forEach(d => {
        const donorDetails = `${d.donor_name}<br><small class="text-secondary">${d.donor_email}</small>`;
        const statusClass = getStatusClass(d.status);
        
        // Define Action Button based on status
        let actionBtn = '';
        if (d.status === 'Pending Review') {
            actionBtn = `<button class="btn btn-primary btn-sm" onclick="openReviewModal(${d.id})"><i class="fa-solid fa-clipboard-check"></i> Verify & Link NGO</button>`;
        } else if (d.status === 'Accepted') {
            actionBtn = `<button class="btn btn-accent btn-sm" onclick="openVolunteerModal(${d.id})"><i class="fa-solid fa-motorcycle"></i> Assign Rider</button>`;
        } else if (d.status === 'Volunteer Assigned' || d.status === 'Picked Up') {
            actionBtn = `<button class="btn btn-secondary btn-sm" onclick="openVolunteerModal(${d.id})"><i class="fa-solid fa-arrows-spin"></i> Change Rider</button>`;
        } else {
            actionBtn = `<span class="small text-muted">Completed</span>`;
        }
        
        html += `
            <tr>
                <td><strong>${d.item_name}</strong> ${d.emergency_flag ? '⚠️' : ''}</td>
                <td><span class="category-badge ${d.category.lower()}">${d.category}</span></td>
                <td>${d.quantity}</td>
                <td>${donorDetails}</td>
                <td>${d.pincode}</td>
                <td><span class="status-pill ${statusClass}">${d.status}</span></td>
                <td>${actionBtn}</td>
            </tr>
        `;
    });
    tableBody.innerHTML = html;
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

// 5. Verify & Link NGO modal
async function openReviewModal(donationId) {
    const donation = allDonations.find(d => d.id === donationId);
    if (!donation) return;
    
    document.getElementById('reviewDonationId').value = donationId;
    document.getElementById('reviewItemName').textContent = donation.item_name;
    document.getElementById('reviewDesc').textContent = donation.description || 'No description provided.';
    document.getElementById('reviewDonorName').textContent = donation.donor_name;
    document.getElementById('reviewDonorEmail').textContent = donation.donor_email;
    document.getElementById('reviewQty').textContent = donation.quantity;
    document.getElementById('reviewPincode').textContent = donation.pincode;
    document.getElementById('reviewAddress').textContent = donation.address;
    
    // Set Verification Image
    const imgEl = document.getElementById('reviewImg');
    if (donation.image) {
        imgEl.src = `/static/uploads/${donation.image}`;
        imgEl.classList.remove('review-img-fallback');
    } else {
        imgEl.removeAttribute('src');
        imgEl.classList.add('review-img-fallback');
    }
    
    // Clear NGO selections
    clearSelectedNgo();
    
    // Hide Rejection reason panel
    document.getElementById('rejectionPanel').classList.add('d-none');
    document.getElementById('rejectionReason').value = '';
    
    // Fetch nearest matching NGOs
    await fetchMatchingNgos(donation.pincode, donation.category);
    
    document.getElementById('reviewModal').classList.remove('d-none');
}

function closeReviewModal() {
    document.getElementById('reviewModal').classList.add('d-none');
}

async function fetchMatchingNgos(pincode, category) {
    const list = document.getElementById('reviewNgoRecList');
    list.innerHTML = '<p class="text-muted small">Matching NGOs...</p>';
    
    try {
        const response = await fetch(`/api/donor/recommend-ngos?pincode=${pincode}&category=${category}`);
        if (!response.ok) return;
        const data = await response.json();
        const recommended = data.ngos;
        
        if (recommended.length === 0) {
            list.innerHTML = '<p class="text-warning small"><i class="fa-solid fa-circle-exclamation"></i> No local matching NGOs. Search registry for a manual assignment.</p>';
            return;
        }
        
        let html = '';
        recommended.forEach(ngo => {
            const matchLabel = ngo.pincode_match && ngo.category_match ? 'Optimal Match' : (ngo.pincode_match ? 'Pincode Match' : 'Category Match');
            html += `
                <div class="vol-assign-card" onclick="selectNgoForApproval(${ngo.id}, '${ngo.ngo_name}')">
                    <div class="vol-assign-info">
                        <h5>${ngo.ngo_name}</h5>
                        <p>${ngo.address} | Zip: ${ngo.pincode} | Contact: ${ngo.contact}</p>
                    </div>
                    <span class="status-pill accepted">${matchLabel}</span>
                </div>
            `;
        });
        list.innerHTML = html;
    } catch (err) {
        console.error(err);
        list.innerHTML = '<p class="text-danger small">Failed to retrieve matching NGOs.</p>';
    }
}

function selectNgoForApproval(id, name) {
    selectedNgoIdForApproval = id;
    document.getElementById('matchNgoId').value = id;
    document.getElementById('selectedNgoText').textContent = name;
    document.getElementById('selectedNgoBadge').classList.remove('d-none');
}

function clearSelectedNgo() {
    selectedNgoIdForApproval = null;
    document.getElementById('matchNgoId').value = '';
    document.getElementById('selectedNgoText').textContent = 'None';
    document.getElementById('selectedNgoBadge').classList.add('d-none');
}

async function handleApproveSubmit() {
    const donationId = document.getElementById('reviewDonationId').value;
    const ngoId = selectedNgoIdForApproval;
    
    if (!ngoId) {
        showToast('Please select a recipient NGO from matching list first!', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`/api/admin/donations/${donationId}/approve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ngo_id: ngoId })
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Donation Approved & Recipient NGO linked!', 'success');
            closeReviewModal();
            loadConsoleStats();
        } else {
            showToast(result.error || 'Failed to approve donation', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server error', 'error');
    }
}

function openRejectionPanel() {
    document.getElementById('rejectionPanel').classList.remove('d-none');
    document.getElementById('rejectionPanel').scrollIntoView({ behavior: 'smooth' });
}

async function handleRejectSubmit() {
    const donationId = document.getElementById('reviewDonationId').value;
    const reason = document.getElementById('rejectionReason').value.trim();
    
    if (reason === '') {
        showToast('Please write a reason for rejection', 'warning');
        return;
    }
    
    try {
        const response = await fetch(`/api/admin/donations/${donationId}/reject`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason: reason })
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Donation Rejected. Notification sent to donor.', 'warning');
            closeReviewModal();
            loadConsoleStats();
        } else {
            showToast(result.error || 'Failed to reject donation', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server error', 'error');
    }
}

// 6. Assign Volunteer Modal
async function openVolunteerModal(donationId) {
    document.getElementById('assignDonationId').value = donationId;
    
    await fetchAvailableVolunteers();
    document.getElementById('volunteerModal').classList.remove('d-none');
}

function closeVolunteerModal() {
    document.getElementById('volunteerModal').classList.add('d-none');
}

async function fetchAvailableVolunteers() {
    const list = document.getElementById('assignVolList');
    list.innerHTML = '<p class="text-muted">Loading riders...</p>';
    
    try {
        const response = await fetch('/api/admin/volunteers');
        if (!response.ok) return;
        const data = await response.json();
        allVolunteers = data.volunteers;
        
        // Show only active volunteers
        const activeRiders = allVolunteers.filter(v => v.availability === 1);
        
        if (activeRiders.length === 0) {
            list.innerHTML = '<p class="text-warning text-center p-20">No volunteers are currently active. Send a drive invite!</p>';
            return;
        }
        
        let html = '';
        activeRiders.forEach(vol => {
            html += `
                <div class="vol-assign-card" onclick="assignVolunteerToTask(${vol.user_id}, '${vol.name}')">
                    <div class="vol-assign-info">
                        <h5>${vol.name}</h5>
                        <p>${vol.email} | Points: ${vol.reward_points} | Active Load: ${vol.active_tasks}</p>
                    </div>
                    <span class="status-pill delivered">Active</span>
                </div>
            `;
        });
        list.innerHTML = html;
        
    } catch (err) {
        console.error(err);
        list.innerHTML = '<p class="text-danger">Failed to retrieve volunteers.</p>';
    }
}

async function assignVolunteerToTask(volId, volName) {
    const donationId = document.getElementById('assignDonationId').value;
    
    try {
        const response = await fetch(`/api/admin/donations/${donationId}/assign-volunteer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ volunteer_id: volId })
        });
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast(`Task assigned to ${volName}!`, 'success');
            closeVolunteerModal();
            loadConsoleStats();
        } else {
            showToast(result.error || 'Failed to assign volunteer', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server error', 'error');
    }
}

// 7. Load Volunteers performance registry
async function loadVolunteersData() {
    const tableBody = document.getElementById('adminVolunteersTable');
    if (!tableBody) return;
    
    try {
        const response = await fetch('/api/admin/volunteers');
        if (!response.ok) return;
        const data = await response.json();
        allVolunteers = data.volunteers;
        
        if (allVolunteers.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No volunteers registered.</td></tr>';
            return;
        }
        
        let html = '';
        allVolunteers.forEach(v => {
            const availPill = v.availability === 1 ? '<span class="status-pill delivered">Active</span>' : '<span class="status-pill pending">Inactive</span>';
            html += `
                <tr>
                    <td><strong>${v.name}</strong></td>
                    <td>${v.email}</td>
                    <td>${availPill}</td>
                    <td><strong class="text-gold">${v.reward_points}</strong></td>
                    <td>${v.completed_tasks}</td>
                    <td>${v.active_tasks}</td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

// 8. NGO CRUD Registry
async function loadNgosData() {
    const tableBody = document.getElementById('adminNgosTable');
    if (!tableBody) return;
    
    try {
        const response = await fetch('/api/admin/ngos');
        if (!response.ok) return;
        const data = await response.json();
        allNgos = data.ngos;
        
        if (allNgos.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No partnered NGOs registered yet.</td></tr>';
            return;
        }
        
        let html = '';
        allNgos.forEach(ngo => {
            html += `
                <tr>
                    <td><strong>${ngo.ngo_name}</strong></td>
                    <td>${ngo.category.split(',').map(c => `<span class="category-badge ${c.trim().toLowerCase()}">${c.trim()}</span>`).join(' ')}</td>
                    <td>${ngo.contact}</td>
                    <td><strong>${ngo.pincode}</strong></td>
                    <td>${ngo.address}</td>
                    <td>
                        <button class="btn btn-secondary btn-sm" onclick="editNgo(${ngo.id})"><i class="fa-solid fa-edit"></i> Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteNgo(${ngo.id})"><i class="fa-solid fa-trash"></i> Delete</button>
                    </td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

function openNgoModal() {
    document.getElementById('ngoForm').reset();
    document.getElementById('ngoFormId').value = '';
    document.getElementById('ngoModalTitle').textContent = 'Register Partner NGO';
    document.getElementById('ngoModal').classList.remove('d-none');
}

function closeNgoModal() {
    document.getElementById('ngoModal').classList.add('d-none');
}

function editNgo(id) {
    const ngo = allNgos.find(n => n.id === id);
    if (!ngo) return;
    
    document.getElementById('ngoFormId').value = ngo.id;
    document.getElementById('ngoName').value = ngo.ngo_name;
    document.getElementById('ngoCategory').value = ngo.category;
    document.getElementById('ngoContact').value = ngo.contact;
    document.getElementById('ngoPincode').value = ngo.pincode;
    document.getElementById('ngoAddress').value = ngo.address;
    
    document.getElementById('ngoModalTitle').textContent = 'Edit Partner NGO';
    document.getElementById('ngoModal').classList.remove('d-none');
}

async function handleNgoSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('ngoFormId').value;
    const ngo_name = document.getElementById('ngoName').value;
    const category = document.getElementById('ngoCategory').value;
    const contact = document.getElementById('ngoContact').value;
    const pincode = document.getElementById('ngoPincode').value;
    const address = document.getElementById('ngoAddress').value;
    
    const url = id ? `/api/admin/ngos/${id}` : '/api/admin/ngos';
    const method = id ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ngo_name, category, contact, pincode, address })
        });
        
        if (response.ok) {
            showToast(id ? 'NGO updated successfully!' : 'NGO registered successfully!', 'success');
            closeNgoModal();
            loadNgosData();
        } else {
            showToast('Failed to save NGO details', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server error', 'error');
    }
}

async function deleteNgo(id) {
    if (!confirm('Are you sure you want to delete this partner NGO?')) return;
    
    try {
        const response = await fetch(`/api/admin/ngos/${id}`, { method: 'DELETE' });
        if (response.ok) {
            showToast('NGO agency deleted from registry', 'warning');
            loadNgosData();
        }
    } catch (err) {
        console.error(err);
    }
}

// 9. Event CRUD Registry
async function loadEventsData() {
    const tableBody = document.getElementById('adminEventsTable');
    if (!tableBody) return;
    
    try {
        const response = await fetch('/api/admin/events');
        if (!response.ok) return;
        const data = await response.json();
        allEvents = data.events;
        
        if (allEvents.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No volunteer drive campaigns registered.</td></tr>';
            return;
        }
        
        let html = '';
        allEvents.forEach(ev => {
            html += `
                <tr>
                    <td><strong>${ev.title}</strong></td>
                    <td>${ev.date}</td>
                    <td>${ev.location}</td>
                    <td>${ev.description}</td>
                    <td>
                        <button class="btn btn-secondary btn-sm" onclick="editEvent(${ev.id})"><i class="fa-solid fa-edit"></i> Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteEvent(${ev.id})"><i class="fa-solid fa-trash"></i> Delete</button>
                    </td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

function openEventModal() {
    document.getElementById('eventForm').reset();
    document.getElementById('eventFormId').value = '';
    document.getElementById('eventModalTitle').textContent = 'Create Campaign Drive';
    document.getElementById('eventModal').classList.remove('d-none');
}

function closeEventModal() {
    document.getElementById('eventModal').classList.add('d-none');
}

function editEvent(id) {
    const ev = allEvents.find(e => e.id === id);
    if (!ev) return;
    
    document.getElementById('eventFormId').value = ev.id;
    document.getElementById('eventTitle').value = ev.title;
    document.getElementById('eventDate').value = ev.date;
    document.getElementById('eventLocation').value = ev.location;
    document.getElementById('eventDescription').value = ev.description;
    
    document.getElementById('eventModalTitle').textContent = 'Edit Campaign Drive';
    document.getElementById('eventModal').classList.remove('d-none');
}

async function handleEventSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('eventFormId').value;
    const title = document.getElementById('eventTitle').value;
    const date = document.getElementById('eventDate').value;
    const location = document.getElementById('eventLocation').value;
    const description = document.getElementById('eventDescription').value;
    
    const url = id ? `/api/admin/events/${id}` : '/api/admin/events';
    const method = id ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, date, location, description })
        });
        
        if (response.ok) {
            showToast(id ? 'Campaign drive updated!' : 'Campaign drive posted successfully!', 'success');
            closeEventModal();
            loadEventsData();
        } else {
            showToast('Failed to save drive details', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Server error', 'error');
    }
}

async function deleteEvent(id) {
    if (!confirm('Are you sure you want to delete this campaign drive?')) return;
    
    try {
        const response = await fetch(`/api/admin/events/${id}`, { method: 'DELETE' });
        if (response.ok) {
            showToast('Campaign drive removed', 'warning');
            loadEventsData();
        }
    } catch (err) {
        console.error(err);
    }
}

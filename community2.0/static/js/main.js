// UNITYHELP GLOBAL JS HELPERS & CORE LAYOUT SCRIPTS

document.addEventListener('DOMContentLoaded', () => {
    // 1. Mobile Navigation Toggle
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
            const icon = navToggle.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-bars');
                icon.classList.toggle('fa-xmark');
            }
        });
    }

    // 2. Animate Statistics Counters (if on home page)
    const counters = document.querySelectorAll('.counter');
    if (counters.length > 0) {
        const speed = 200; // Counter speed (lower is faster)
        
        const startCounter = (counter) => {
            const target = +counter.getAttribute('data-target');
            const count = +counter.innerText;
            const increment = target / speed;
            
            if (count < target) {
                counter.innerText = Math.ceil(count + (increment || 1));
                setTimeout(() => startCounter(counter), 10);
            } else {
                counter.innerText = target;
            }
        };

        // Use Intersection Observer to animate only when visible
        const observer = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const counter = entry.target;
                    counter.innerText = '0';
                    startCounter(counter);
                    observer.unobserve(counter);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach(counter => observer.observe(counter));
    }

    // 3. Contact Form Submission (Mocking)
    const contactForm = document.getElementById('homeContactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            showToast('Thank you! Your message has been sent successfully.', 'success');
            contactForm.reset();
        });
    }
});

// 4. Toast Notifications System
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'warning') iconClass = 'fa-circle-exclamation';
    if (type === 'error') iconClass = 'fa-triangle-exclamation';
    
    toast.innerHTML = `
        <i class="fa-solid ${iconClass}"></i>
        <div class="toast-message">${message}</div>
    `;
    
    container.appendChild(toast);
    
    // Slide out after 3.5s and remove at 4s
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse forwards';
        toast.style.opacity = '0';
    }, 3500);
    
    setTimeout(() => {
        toast.remove();
    }, 3900);
}

// 5. Shared Side Navigation Tab Trigger
function initDashboardTabs(onTabSwitchCallback = null) {
    const menuItems = document.querySelectorAll('.sidebar-menu li');
    const tabs = document.querySelectorAll('.dashboard-tab-content');
    
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabName = item.getAttribute('data-tab');
            
            // Remove active classes
            menuItems.forEach(mi => mi.classList.remove('active'));
            tabs.forEach(tab => tab.classList.remove('active'));
            
            // Set active class
            item.classList.add('active');
            const targetTab = document.getElementById(`tab-${tabName}`);
            if (targetTab) targetTab.classList.add('active');
            
            // Fire callback if any
            if (onTabSwitchCallback) {
                onTabSwitchCallback(tabName);
            }
            
            // Smooth scroll content back to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });
}

import { initializeApp } from "firebase/app";
import { 
    getAuth, 
    GoogleAuthProvider, 
    signInWithPopup,
    onAuthStateChanged,
    updateProfile,
    signOut
} from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, collection, getDocs, deleteDoc, addDoc, query, orderBy } from "firebase/firestore";

// --- Configuration ---
import firebaseConfig from './firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
let currentUser = null;

// Replace this with your business WhatsApp number (include country code, no + or spaces)
const WHATSAPP_NUMBER = "1234567890";

// --- State ---
let menuData = [];
let cart = [];
let currentCategory = 'All';
let searchQuery = '';

// --- DOM Elements ---
const menuGrid = document.getElementById('menuGrid');
const categoryFilters = document.getElementById('categoryFilters');
const searchInput = document.getElementById('searchInput');
const bottomCartBar = document.getElementById('bottomCartBar');
const bottomCartBtn = document.getElementById('bottomCartBtn');
const bottomCartCount = document.getElementById('bottomCartCount');
const bottomCartTotal = document.getElementById('bottomCartTotal');
const cartModal = document.getElementById('cartModal');
const closeCart = document.getElementById('closeCart');
const loginBtn = document.getElementById('loginBtn');
const profileBtn = document.getElementById('profileBtn');
const profileModal = document.getElementById('profileModal');
const closeProfile = document.getElementById('closeProfile');
const saveProfileBtn = document.getElementById('saveProfileBtn');
const logoutBtn = document.getElementById('logoutBtn');
const profileNameDisplay = document.getElementById('profileNameDisplay');
const loginModal = document.getElementById('loginModal');
const closeLogin = document.getElementById('closeLogin');
const googleLoginBtn = document.getElementById('googleLoginBtn');
const cartItemsContainer = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const checkoutForm = document.getElementById('checkoutForm');
const confirmationModal = document.getElementById('confirmationModal');
const closeConfirmation = document.getElementById('closeConfirmation');
const backToHome = document.getElementById('backToHome');
const hamburger = document.querySelector('.hamburger');
const navLinks = document.querySelector('.nav-links');

// Set current year
document.getElementById('year').textContent = new Date().getFullYear();

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    fetchMenu();
    setupEventListeners();
    setupAuthListener();
});

// --- Auth Listener ---
function setupAuthListener() {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            loginBtn.style.display = 'none';
            profileBtn.style.display = 'flex';
            
            if (user.email === 'nothzing000000@gmail.com') {
                adminBtn.style.display = 'flex';
            } else {
                adminBtn.style.display = 'none';
            }
            
            let displayName = user.displayName || user.phoneNumber || 'User';
            profileNameDisplay.textContent = displayName;

            try {
                const docRef = doc(db, 'users', user.uid);
                const docSnap = await getDoc(docRef);
                
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    if(data.name) profileNameDisplay.textContent = data.name;
                    document.getElementById('profileName').value = data.name || user.displayName || '';
                    document.getElementById('profilePhone').value = data.phone || user.phoneNumber || '';
                    document.getElementById('profileAddress').value = data.address || '';
                    
                    // Pre-fill checkout
                    document.getElementById('name').value = data.name || user.displayName || '';
                    document.getElementById('phone').value = data.phone || user.phoneNumber || '';
                    document.getElementById('deliveryAddress').value = data.address || '';
                } else {
                    document.getElementById('profileName').value = user.displayName || '';
                    document.getElementById('profilePhone').value = user.phoneNumber || '';
                    document.getElementById('name').value = user.displayName || '';
                    document.getElementById('phone').value = user.phoneNumber || '';
                }
            } catch (error) {
                console.error("Error fetching user profile:", error);
            }
        } else {
            currentUser = null;
            loginBtn.style.display = 'block';
            profileBtn.style.display = 'none';
            adminBtn.style.display = 'none';
        }
    });
}

// --- Fetch Menu ---
async function fetchMenu() {
    try {
        const menuSnapshot = await getDocs(collection(db, 'menuItems'));
        
        if (menuSnapshot.empty) {
            // Fallback to menu.json if Firestore is empty
            const response = await fetch('menu.json');
            if (!response.ok) throw new Error('Failed to load menu');
            menuData = await response.json();
            
            // Auto-populate Firestore for the first time
            for (const item of menuData) {
                // Generate a random ID if not exists, but use item.id as doc id if available
                const itemId = item.id ? String(item.id) : Date.now().toString() + Math.random().toString(36).substring(2);
                item.id = itemId;
                try {
                    await setDoc(doc(db, 'menuItems', itemId), item);
                } catch (e) {
                    console.error("Failed to seed menu item:", e);
                }
            }
        } else {
            menuData = menuSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
        
        setupCategories();
        renderMenu();
        if (document.getElementById('adminModal').style.display === 'flex') {
            renderAdminMenu();
        }
    } catch (error) {
        console.error('Error fetching menu:', error);
        menuGrid.innerHTML = '<p class="text-center">Sorry, unable to load the menu at this time.</p>';
    }
}

// --- Setup Categories ---
function setupCategories() {
    const categories = ['All', ...new Set(menuData.map(item => item.category))];
    
    categoryFilters.innerHTML = categories.map(category => `
        <button class="filter-btn ${category === 'All' ? 'active' : ''}" data-category="${category}">
            ${category}
        </button>
    `).join('');

    // Add event listeners to new buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentCategory = e.target.dataset.category;
            renderMenu();
        });
    });
}

// --- Render Menu ---
function renderMenu() {
    let filteredMenu = menuData;
    
    if (currentCategory !== 'All') {
        filteredMenu = filteredMenu.filter(item => item.category === currentCategory);
    }
    
    if (searchQuery) {
        const lowerQuery = searchQuery.toLowerCase();
        filteredMenu = filteredMenu.filter(item => item.name.toLowerCase().includes(lowerQuery));
    }
    
    if (filteredMenu.length === 0) {
        menuGrid.innerHTML = '<p class="text-center full-width">No items found matching your criteria.</p>';
        return;
    }
    
    menuGrid.innerHTML = filteredMenu.map(item => `
        <div class="menu-card">
            <div class="menu-card-img" style="background-image: url('${item.image}')"></div>
            <div class="menu-card-content">
                <h3>${item.name}</h3>
                <p class="price">₹${item.price}</p>
                <button class="btn primary-btn add-to-cart" data-id="${item.id}">Add to Cart</button>
            </div>
        </div>
    `).join('');
    
    // Add cart event listeners
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.dataset.id;
            addToCart(id, e.target);
        });
    });
}

// --- Cart Logic ---
function addToCart(id, btnElement) {
    const item = menuData.find(i => String(i.id) === String(id));
    if (!item) return;
    
    const existingItem = cart.find(cartItem => String(cartItem.id) === String(id));
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ ...item, quantity: 1 });
    }
    
    if (btnElement) {
        const originalText = btnElement.textContent;
        btnElement.textContent = 'Added!';
        btnElement.style.transform = 'scale(1.05)';
        setTimeout(() => {
            btnElement.textContent = originalText;
            btnElement.style.transform = 'scale(1)';
        }, 500);
    }

    const bottomCartBar = document.querySelector('.bottom-cart-bar');
    if (bottomCartBar) {
        bottomCartBar.classList.remove('bounce');
        void bottomCartBar.offsetWidth; // trigger reflow
        bottomCartBar.classList.add('bounce');
    }

    updateCartUI();
}

window.removeFromCart = function(id) {
    cart = cart.filter(item => String(item.id) !== String(id));
    updateCartUI();
}

window.updateQuantity = function(id, change) {
    const item = cart.find(i => String(i.id) === String(id));
    if (item) {
        item.quantity += change;
        if (item.quantity <= 0) {
            window.removeFromCart(id);
        } else {
            updateCartUI();
        }
    }
}

function updateCartUI() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    let total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    // Update bottom bar
    if (totalItems > 0) {
        bottomCartCount.textContent = `${totalItems} ITEM${totalItems > 1 ? 'S' : ''}`;
        bottomCartTotal.textContent = `₹${total}`;
        if (!bottomCartBar.classList.contains('active')) {
            bottomCartBar.classList.add('active');
        }
        
        // Bounce animation
        bottomCartBar.classList.remove('bounce');
        void bottomCartBar.offsetWidth; // trigger reflow
        bottomCartBar.classList.add('bounce');
    } else {
        bottomCartBar.classList.remove('active');
    }
    
    // Render modal cart items
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="empty-cart-msg">Your cart is empty.</p>';
        checkoutForm.classList.remove('active');
        cartTotal.textContent = '0';
        return;
    }
    
    checkoutForm.classList.add('active');
    
    cartItemsContainer.innerHTML = cart.map(item => {
        return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <h4>${item.name}</h4>
                    <p>₹${item.price}</p>
                </div>
                <div class="cart-controls">
                    <button class="qty-btn" onclick="updateQuantity('${item.id}', -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                    <button class="remove-btn" onclick="removeFromCart('${item.id}')">🗑️</button>
                </div>
            </div>
        `;
    }).join('');
    
    cartTotal.textContent = total;
}

// --- Event Listeners ---
function setupEventListeners() {
    // Navbar scroll effect
    const navbar = document.querySelector('.navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Search
    const heroSearchInput = document.getElementById('heroSearchInput');
    const heroSearchBtn = document.getElementById('heroSearchBtn');

    if (heroSearchInput && heroSearchBtn) {
        heroSearchBtn.addEventListener('click', () => {
            searchInput.value = heroSearchInput.value;
            searchQuery = heroSearchInput.value;
            renderMenu();
            document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
        });
        
        heroSearchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                heroSearchBtn.click();
            }
        });
    }

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderMenu();
    });

    // Mobile Nav
    hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        hamburger.classList.toggle('active');
    });

    // Modals
    loginBtn.addEventListener('click', () => {
        loginModal.classList.add('active');
    });

    closeLogin.addEventListener('click', () => {
        loginModal.classList.remove('active');
        resetLoginModal();
    });

    profileBtn.addEventListener('click', () => {
        profileModal.classList.add('active');
    });

    closeProfile.addEventListener('click', () => {
        profileModal.classList.remove('active');
    });

    saveProfileBtn.addEventListener('click', async () => {
        if (!currentUser) return;
        const newName = document.getElementById('profileName').value;
        const newAddress = document.getElementById('profileAddress').value;
        const originalText = saveProfileBtn.textContent;
        saveProfileBtn.textContent = 'Saving...';
        
        try {
            if (newName && newName !== currentUser.displayName) {
                await updateProfile(currentUser, { displayName: newName });
            }
            await setDoc(doc(db, 'users', currentUser.uid), {
                name: newName,
                phone: document.getElementById('profilePhone').value,
                address: newAddress
            }, { merge: true });
            
            profileNameDisplay.textContent = newName || currentUser.phoneNumber || 'User';
            // Update checkout fields
            document.getElementById('name').value = newName;
            document.getElementById('deliveryAddress').value = newAddress;
            
            alert('Profile updated successfully!');
            profileModal.classList.remove('active');
        } catch(e) {
            console.error("Error saving profile", e);
            alert('Failed to update profile.');
        }
        saveProfileBtn.textContent = originalText;
    });

    logoutBtn.addEventListener('click', async () => {
        try {
            await signOut(auth);
            profileModal.classList.remove('active');
            alert('Logged out successfully.');
        } catch (error) {
            console.error("Error signing out", error);
        }
    });

    bottomCartBtn.addEventListener('click', () => {
        cartModal.classList.add('active');
        updateCartUI();
    });

    closeCart.addEventListener('click', () => {
        cartModal.classList.remove('active');
    });

    closeConfirmation.addEventListener('click', () => {
        confirmationModal.classList.remove('active');
    });
    
    backToHome.addEventListener('click', () => {
        confirmationModal.classList.remove('active');
    });

    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === cartModal) cartModal.classList.remove('active');
        if (e.target === profileModal) profileModal.classList.remove('active');
        if (e.target === loginModal) {
            loginModal.classList.remove('active');
            resetLoginModal();
        }
        if (e.target === confirmationModal) confirmationModal.classList.remove('active');
    });

    // Login Logic
    googleLoginBtn.addEventListener('click', async () => {
        googleLoginBtn.innerHTML = 'Connecting...';
        const provider = new GoogleAuthProvider();
        try {
            const result = await signInWithPopup(auth, provider);
            const user = result.user;
            loginSuccess(user.displayName || user.email || 'Google User');
        } catch (error) {
            console.error("Google sign in failed", error);
            alert('Failed to login with Google.');
            googleLoginBtn.innerHTML = 'Continue with Google';
        }
    });

    function loginSuccess(userName) {
        loginModal.classList.remove('active');
        alert('Successfully logged in!');
        resetLoginModal();
    }

    function resetLoginModal() {
        setTimeout(() => {
            googleLoginBtn.innerHTML = `
                <svg width="24" height="24" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google
            `;
        }, 300);
    }

    // Form Submission
    checkoutForm.addEventListener('submit', handleCheckout);
}

// --- Checkout Handling ---
async function handleCheckout(e) {
    e.preventDefault();
    
    if (cart.length === 0) return;

    const submitBtn = checkoutForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Processing...';
    submitBtn.disabled = true;
    
    const name = document.getElementById('name').value;
    const phone = document.getElementById('phone').value;
    const pickupTime = document.getElementById('pickupTime').value;
    const deliveryAddress = document.getElementById('deliveryAddress').value;
    const notes = document.getElementById('notes').value;
    
    const itemsList = cart.map(item => `${item.quantity}x ${item.name} (₹${(item.price * item.quantity).toFixed(2)})`).join('\n');
    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2);
    
    const message = `*New Order from Padma Home Food*\n\n` +
                    `*Customer Details:*\n` +
                    `Name: ${name}\n` +
                    `Phone: ${phone}\n` +
                    `Pickup/Delivery Time: ${pickupTime}\n` +
                    `Address: ${deliveryAddress || 'Pickup'}\n\n` +
                    `*Order Items:*\n${itemsList}\n\n` +
                    `*Total: ₹${totalAmount}*\n\n` +
                    (notes ? `*Notes:* ${notes}` : '');

    try {
        const orderData = {
            name,
            phone,
            pickupTime,
            deliveryAddress,
            notes,
            items: cart,
            totalAmount: parseFloat(totalAmount),
            timestamp: Date.now(),
            status: 'new'
        };

        await addDoc(collection(db, 'orders'), orderData);
        
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/919666817773?text=${encodedMessage}`;
        window.open(whatsappUrl, '_blank');
        
        showSuccess();
    } catch (error) {
        console.error('Checkout error:', error);
        alert('There was an error processing your order. Please try again.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function showSuccess() {
    // Clear cart and form
    cart = [];
    updateCartUI();
    checkoutForm.reset();
    
    // Switch modals
    cartModal.classList.remove('active');
    confirmationModal.classList.add('active');
}

// --- Admin Panel Logic ---
const adminBtn = document.getElementById('adminBtn');
const adminModal = document.getElementById('adminModal');
const closeAdminBtn = document.getElementById('closeAdmin');
const adminMenuContainer = document.getElementById('adminMenuContainer');
const addMenuItemBtn = document.getElementById('addMenuItemBtn');

adminBtn.addEventListener('click', () => {
    adminModal.classList.add('active');
    renderAdminMenu();
    renderAdminOrders();
});

closeAdminBtn.addEventListener('click', () => {
    adminModal.classList.remove('active');
});

async function renderAdminOrders() {
    const adminOrdersContainer = document.getElementById('adminOrdersContainer');
    if (!adminOrdersContainer) return;
    
    adminOrdersContainer.innerHTML = '<p>Loading orders...</p>';
    try {
        const q = query(collection(db, 'orders'), orderBy('timestamp', 'desc'));
        const ordersSnapshot = await getDocs(q);
        
        if (ordersSnapshot.empty) {
            adminOrdersContainer.innerHTML = '<p>No orders yet.</p>';
            return;
        }
        
        adminOrdersContainer.innerHTML = '';
        ordersSnapshot.forEach(doc => {
            const order = doc.data();
            const orderDiv = document.createElement('div');
            orderDiv.style.cssText = 'border: 1px solid #ddd; padding: 15px; margin-bottom: 10px; border-radius: 8px; background: white; color: var(--text-main)';
            
            const date = new Date(order.timestamp).toLocaleString();
            const itemsHtml = order.items.map(item => `<div>${item.quantity}x ${item.name} (₹${item.price})</div>`).join('');
            
            orderDiv.innerHTML = `
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 10px;">
                    <strong>${order.name} - ${order.phone}</strong>
                    <span style="color: #666; font-size: 0.9em;">${date}</span>
                </div>
                <div style="margin-bottom: 10px;">
                    <div><strong>Pickup:</strong> ${order.pickupTime}</div>
                    ${order.deliveryAddress ? `<div><strong>Address:</strong> ${order.deliveryAddress}</div>` : ''}
                    ${order.notes ? `<div><strong>Notes:</strong> ${order.notes}</div>` : ''}
                </div>
                <div style="background: #f9f9f9; padding: 10px; border-radius: 4px; margin-bottom: 10px;">
                    ${itemsHtml}
                </div>
                <div style="text-align: right; font-size: 1.1em;">
                    <strong>Total: ₹${order.totalAmount}</strong>
                </div>
            `;
            adminOrdersContainer.appendChild(orderDiv);
        });
    } catch (e) {
        console.error("Error fetching orders:", e);
        adminOrdersContainer.innerHTML = '<p>Error loading orders. Make sure you have permission.</p>';
    }
}

function renderAdminMenu() {
    adminMenuContainer.innerHTML = '';
    menuData.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.style.cssText = 'border: 1px solid #ddd; padding: 15px; margin-bottom: 10px; border-radius: 8px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; background: white; color: var(--text-main)';
        
        itemDiv.innerHTML = `
            <input type="text" value="${item.name}" id="admin-name-${index}" placeholder="Name" style="flex: 1; min-width: 150px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
            <input type="number" value="${item.price}" id="admin-price-${index}" placeholder="Price" style="width: 80px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
            <input type="text" value="${item.category}" id="admin-category-${index}" placeholder="Category" style="width: 100px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
            <div style="flex: 2; min-width: 250px; display: flex; align-items: center; gap: 10px;">
                <img src="${item.image}" id="admin-image-preview-${index}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px; border: 1px solid #ccc;">
                <input type="file" accept="image/*" id="admin-image-upload-${index}" style="flex: 1; font-size: 0.8rem;">
                <input type="hidden" id="admin-image-${index}" value="${item.image}">
            </div>
            <input type="text" value="${item.description}" id="admin-desc-${index}" placeholder="Description" style="flex: 2; min-width: 200px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
            <button class="btn primary-btn" onclick="saveAdminItem(${index})" style="padding: 8px 15px; border-radius: 4px;">Save</button>
            <button class="btn" onclick="deleteAdminItem('${item.id}', ${index})" style="padding: 8px 15px; border-radius: 4px; border: 1px solid red; color: red; background: transparent;">Delete</button>
        `;
        adminMenuContainer.appendChild(itemDiv);
        
        // Handle image upload preview and base64 conversion
        const imageUpload = document.getElementById(`admin-image-upload-${index}`);
        const imagePreview = document.getElementById(`admin-image-preview-${index}`);
        const imageHidden = document.getElementById(`admin-image-${index}`);
        
        imageUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(event) {
                    const base64String = event.target.result;
                    imagePreview.src = base64String;
                    imageHidden.value = base64String;
                };
                reader.readAsDataURL(file);
            }
        });
    });
}

window.saveAdminItem = async (index) => {
    const item = menuData[index];
    const newName = document.getElementById(`admin-name-${index}`).value;
    const newPrice = document.getElementById(`admin-price-${index}`).value;
    const newCategory = document.getElementById(`admin-category-${index}`).value;
    const newImage = document.getElementById(`admin-image-${index}`).value;
    const newDesc = document.getElementById(`admin-desc-${index}`).value;

    const updatedItem = {
        ...item,
        name: newName,
        price: parseFloat(newPrice) || 0,
        category: newCategory,
        image: newImage,
        description: newDesc
    };

    try {
        await setDoc(doc(db, 'menuItems', String(item.id)), updatedItem);
        menuData[index] = updatedItem;
        fetchMenu(); // Re-render main menu
        const btn = document.querySelector(`button[onclick="saveAdminItem(${index})"]`);
        const originalText = btn.textContent;
        btn.textContent = 'Saved!';
        setTimeout(() => btn.textContent = originalText, 2000);
    } catch (e) {
        console.error("Error saving:", e);
    }
};

window.deleteAdminItem = async (itemId, index) => {
    try {
        await deleteDoc(doc(db, 'menuItems', String(itemId)));
        menuData.splice(index, 1);
        fetchMenu();
        renderAdminMenu();
    } catch (e) {
        console.error("Error deleting:", e);
    }
};

addMenuItemBtn.addEventListener('click', async () => {
    const newItemId = Date.now().toString();
    const newItem = {
        id: newItemId,
        name: "New Item",
        price: 0,
        category: "All",
        image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=500&q=80",
        description: "Delicious new dish"
    };
    
    try {
        await setDoc(doc(db, 'menuItems', newItemId), newItem);
        menuData.unshift(newItem);
        fetchMenu();
        renderAdminMenu();
    } catch (e) {
        console.error("Error adding item:", e);
    }
});

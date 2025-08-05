// Import Firebase services and functions
import { auth, db } from './firebase-config.js';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/9.15.0/firebase-auth.js";
import {
    doc,
    setDoc,
    getDoc,
    collection,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/9.15.0/firebase-firestore.js";

// --- DOM Element References ---
// General App Elements
const appContainer = document.getElementById('app-container');
// Selects all direct div children of main (our views) - Reverted selector
const allViews = document.querySelectorAll('main > div'); 

// Global Header Elements (now specific to tracker-view header)
const trackerHeader = document.getElementById('tracker-header'); // Reverted to original use (date/score)
const userEmailDisplay = document.getElementById('user-email-display');
const logoutBtn = document.getElementById('logout-btn');

// Auth View Elements
const authView = document.getElementById('auth-view');
const loginContainer = document.getElementById('login-container');
const signupContainer = document.getElementById('signup-container');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const showSignup = document.getElementById('show-signup');
const showLogin = document.getElementById('show-login');

// Onboarding View Elements
const onboardingView = document.getElementById('onboarding-view');
const startTrackingBtn = document.getElementById('start-tracking-btn');

// Tracker View Elements
const trackerView = document.getElementById('tracker-view');
// trackerDateDisplay is removed, trackerHeader handles date/score again
const habitButtonsContainer = document.getElementById('habit-buttons-container');
const lockDayButton = document.getElementById('lock-day-button');
const viewProgressLink = document.getElementById('view-progress-link');

// Progress View Elements
const progressView = document.getElementById('progress-view');
const backToTrackerLink = document.getElementById('back-to-tracker-link');
const currentStreakSpan = document.getElementById('current-streak');
const totalDaysLoggedSpan = document.getElementById('total-days-logged');

// Confirmation Modal Elements
const confirmationModal = document.getElementById('confirmation-modal');
const modalText = document.getElementById('modal-text');
const cancelLockBtn = document.getElementById('cancel-lock-btn');
const confirmLockBtn = document.getElementById('confirm-lock-btn');

// --- Global State Variables ---
let completedHabits = new Set(); // Stores IDs of habits completed for the current day

// --- View Management Functions ---

/**
 * Hides all views and displays the specified view.
 * @param {string} viewId - The ID of the view to show (e.g., 'auth-view', 'tracker-view').
 */
function showView(viewId) {
    allViews.forEach(view => view.classList.add('hidden')); // Hide all views
    document.getElementById(viewId).classList.remove('hidden'); // Show the target view

    // Reverted: Global header visibility is no longer managed here.
    // The header is now part of tracker-view, so it will only show when tracker-view is active.
}

// --- App Initialization ---

// Ensures the DOM is fully loaded before attaching event listeners or manipulating elements
document.addEventListener('DOMContentLoaded', () => {
    // Initially, display the authentication view
    showView('auth-view');

    // Event listeners for toggling between login and signup forms
    showSignup.addEventListener('click', (e) => {
        e.preventDefault(); // Prevent default link behavior
        loginContainer.classList.add('hidden');
        signupContainer.classList.remove('hidden');
    });

    showLogin.addEventListener('click', (e) => {
        e.preventDefault(); // Prevent default link behavior
        signupContainer.classList.add('hidden');
        loginContainer.classList.remove('hidden');
    });
});

// --- Authentication Logic ---

// Listens for changes in the user's authentication state (login/logout)
onAuthStateChanged(auth, user => {
    if (user) {
        // User is signed in
        console.log('User is logged in:', user.uid);
        // Set the date in the tracker header regardless of view
        trackerHeader.textContent = `Today is ${new Date().toLocaleDateString()}`; // Reverted to trackerHeader
        userEmailDisplay.textContent = user.email; // Display user's email

        // Check if this is a new user who just signed up and needs onboarding
        if (localStorage.getItem('isNewUser') === 'true') {
            showView('onboarding-view');
        } else {
            // Existing user, go directly to tracker and load their data for today
            showView('tracker-view');
            loadTodaysData();
        }
    } else {
        // User is signed out
        console.log('User is logged out.');
        showView('auth-view'); // Return to authentication view
    }
});

// Handles user signup form submission
signupForm.addEventListener('submit', (e) => {
    e.preventDefault(); // Prevent default form submission
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    createUserWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
            console.log('New user created:', userCredential.user);
            // Set a flag in local storage to indicate a new user for onboarding flow
            localStorage.setItem('isNewUser', 'true');
            // onAuthStateChanged will handle showing the onboarding view
        })
        .catch((error) => {
            alert(`Signup Error: ${error.message}`);
        });
});

// Handles user login form submission
loginForm.addEventListener('submit', (e) => {
    e.preventDefault(); // Prevent default form submission
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    signInWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
            console.log('User logged in:', userCredential.user);
            // onAuthStateChanged will handle showing the tracker view and loading data
        })
        .catch((error) => {
            alert(`Login Error: ${error.message}`);
        });
});

// Handles user logout button click
logoutBtn.addEventListener('click', () => {
    signOut(auth)
        .then(() => {
            console.log('User signed out successfully.');
            // onAuthStateChanged will handle showing the auth view
        })
        .catch((error) => {
            alert(`Logout Error: ${error.message}`);
        });
});

// Handles completion of the onboarding flow
startTrackingBtn.addEventListener('click', () => {
    localStorage.removeItem('isNewUser'); // Remove the new user flag
    showView('tracker-view'); // Transition to the main tracker view
    loadTodaysData(); // Load data for the current day
});

// --- Tracker Interaction Logic ---

/**
 * Updates the text and visibility of the "Lock Day" button based on completed habits.
 */
function updateLockButton() {
    const count = completedHabits.size;
    if (count > 0) {
        lockDayButton.classList.remove('hidden');
        lockDayButton.textContent = `Lock in ${count}/5`;
    } else {
        lockDayButton.classList.add('hidden');
    }
}

/**
 * Handles clicks on habit buttons, toggling their completion status.
 * @param {Event} e - The click event object.
 */
function handleHabitClick(e) {
    const button = e.target.closest('.habit-button');
    if (!button) return; // Not a habit button click

    // Prevent interaction if the button is disabled (day is locked)
    if (button.disabled) return;

    const habitId = button.id;
    button.classList.toggle('is-completed'); // Toggle the visual state

    // Update the completedHabits Set
    if (button.classList.contains('is-completed')) {
        completedHabits.add(habitId);
    } else {
        completedHabits.delete(habitId);
    }
    
    updateLockButton(); // Update the lock button's state
}

// Uses event delegation to handle clicks on any habit button within its container
habitButtonsContainer.addEventListener('click', handleHabitClick);

// --- Data Loading and Saving Logic ---

/**
 * Generates a consistent date string for today (YYYY-MM-DD).
 * @returns {string} The formatted date string.
 */
function getTodayDateString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Renders the tracker UI in a "locked" state based on provided entry data.
 * Disables habit buttons and updates the header.
 * @param {Object} entryData - The daily entry data from Firestore.
 */
function renderLockedState(entryData) {
    // Clear current completed habits and rebuild from entryData
    completedHabits.clear();
    
    // Disable all habit buttons and set their completed state
    document.querySelectorAll('.habit-button').forEach(btn => {
        btn.disabled = true; // Disable interaction
        const habitId = btn.id.replace('habit-', ''); // Extract habit name (e.g., 'time')
        if (entryData[habitId + 'Completed']) { // Check if this specific habit was completed
            btn.classList.add('is-completed');
            completedHabits.add(btn.id); // Add to set for internal consistency
        } else {
            btn.classList.remove('is-completed');
        }
    });
    lockDayButton.classList.add('hidden'); // Hide the lock button
    trackerHeader.textContent = `Day Locked! Score: ${entryData.score}/5`; // Update trackerHeader
}

/**
 * Loads today's daily entry data from Firestore for the current user.
 * If data exists, it renders the locked state; otherwise, it resets the tracker.
 */
async function loadTodaysData() {
    const user = auth.currentUser;
    if (!user) {
        console.warn('No user logged in to load today\'s data.');
        return;
    }

    const dateString = getTodayDateString();
    const docId = `${user.uid}_${dateString}`; // Unique document ID for today's entry
    
    console.log('Checking for existing data with ID:', docId);
    
    try {
        const docRef = doc(db, 'daily_entries', docId);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
            const entryData = docSnap.data();
            console.log('Found existing entry for today:', entryData);
            renderLockedState(entryData); // Render UI based on loaded data
        } else {
            console.log('No entry for today, starting fresh.');
            // Reset UI for a new day
            document.querySelectorAll('.habit-button').forEach(btn => {
                btn.disabled = false; // Enable buttons
                btn.classList.remove('is-completed'); // Clear completed state
            });
            completedHabits.clear(); // Clear the set of completed habits
            updateLockButton(); // Update lock button visibility
            trackerHeader.textContent = `Today is ${new Date().toLocaleDateString()}`; // Reset trackerHeader
        }
    } catch (error) {
        console.error('Error loading today\'s data:', error);
        alert(`Error loading today's data: ${error.message}`);
    }
}

/**
 * Displays the confirmation modal before locking the day.
 */
function handleLockDay() {
    const count = completedHabits.size;
    modalText.textContent = `You are about to lock a score of ${count}/5. This cannot be changed.`;
    confirmationModal.classList.remove('hidden'); // Show the modal
}

/**
 * Confirms the day's entry and saves it to Firestore.
 * Disables interaction after saving.
 */
async function confirmLockDay() {
    const user = auth.currentUser;
    if (!user) return; // Should not happen if user is on tracker view

    const dateString = getTodayDateString();
    const score = completedHabits.size;

    // Prepare the data object for Firestore
    const entryData = {
        userId: user.uid,
        date: dateString,
        score: score,
        timeCompleted: completedHabits.has('habit-time'),
        relationshipsCompleted: completedHabits.has('habit-relationships'),
        incomeCompleted: completedHabits.has('habit-income'),
        bodyCompleted: completedHabits.has('habit-body'),
        expansionCompleted: completedHabits.has('habit-expansion'),
        timestamp: new Date().toISOString() // Add a timestamp for record-keeping
    };

    console.log('Attempting to save data:', entryData);

    try {
        const docId = `${user.uid}_${dateString}`; // Custom document ID
        const docRef = doc(db, 'daily_entries', docId);
        
        await setDoc(docRef, entryData); // Save (or overwrite) the document
        console.log('Document successfully written with ID:', docId);
        
        confirmationModal.classList.add('hidden'); // Hide the modal
        renderLockedState(entryData); // Update UI to locked state
        
        alert(`Day successfully locked with score ${score}/5!`);
        
    } catch (e) {
        console.error('Error adding document:', e);
        alert(`There was an error saving your day: ${e.message}\nPlease check the console for more details and try again.`);
    }
}

// Event listeners for the lock day functionality and confirmation modal
lockDayButton.addEventListener('click', handleLockDay);
cancelLockBtn.addEventListener('click', () => confirmationModal.classList.add('hidden'));
confirmLockBtn.addEventListener('click', confirmLockDay);

// --- Progress View Logic ---

/**
 * Calculates the current streak of consecutive days logged.
 * @param {string[]} dates - An array of date strings (YYYY-MM-DD) for logged entries.
 * @returns {number} The length of the current streak.
 */
function calculateStreak(dates) {
    if (dates.length === 0) return 0;

    // Sort dates in descending order (most recent first)
    dates.sort((a, b) => new Date(b) - new Date(a));

    let streak = 0;
    const today = new Date(getTodayDateString());
    today.setHours(0, 0, 0, 0); // Normalize to start of day

    let isCurrentStreakActive = false;
    const firstDate = new Date(dates[0]);
    firstDate.setHours(0, 0, 0, 0);

    // Check if the most recent log is today or yesterday to start a current streak
    if (firstDate.getTime() === today.getTime()) {
        isCurrentStreakActive = true;
        streak = 1;
    } else {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);
        if (firstDate.getTime() === yesterday.getTime()) {
            isCurrentStreakActive = true;
            streak = 1;
        }
    }

    if (isCurrentStreakActive) {
        for (let i = 0; i < dates.length - 1; i++) {
            const current = new Date(dates[i]);
            current.setHours(0, 0, 0, 0);
            const next = new Date(dates[i+1]);
            next.setHours(0, 0, 0, 0);
            
            const diffDays = (current - next) / (1000 * 60 * 60 * 24);
            if (diffDays === 1) { // Check for exactly one day difference
                streak++;
            } else if (diffDays === 0) {
                // Same day, ignore (shouldn't happen with unique doc IDs, but good for robustness)
                continue;
            } else {
                // Gap of more than one day, streak is broken
                break; 
            }
        }
    }
    return streak;
}

/**
 * Loads and displays the user's progress data (total days logged, current streak).
 */
async function loadProgressData() {
    const user = auth.currentUser;
    if (!user) {
        console.warn('No user logged in for progress data.');
        return;
    }

    try {
        // Query all daily entries for the current user
        const q = query(collection(db, "daily_entries"), where("userId", "==", user.uid));
        const querySnapshot = await getDocs(q);
        
        const allDates = [];
        querySnapshot.forEach(doc => {
            allDates.push(doc.data().date); // Collect all logged dates
        });

        totalDaysLoggedSpan.textContent = allDates.length; // Update total days
        currentStreakSpan.textContent = calculateStreak(allDates); // Calculate and update streak
        console.log('Progress data loaded:', { totalDays: allDates.length, streak: calculateStreak(allDates) });
    } catch (error) {
        console.error('Error loading progress data:', error);
        alert(`Error loading progress data: ${error.message}`);
    }
}

// Event listener for navigating to the progress view
viewProgressLink.addEventListener('click', (e) => {
    e.preventDefault();
    loadProgressData(); // Load data before showing the view
    showView('progress-view');
});

// Event listener for navigating back to the tracker view
backToTrackerLink.addEventListener('click', (e) => {
    e.preventDefault();
    showView('tracker-view');
    // When returning to tracker, reload today's data to ensure correct state
    loadTodaysData(); 
});

// --- Debugging Utility (Optional) ---
// Expose a function to the global window object for easy debugging in the browser console
window.debugFirestore = async function() {
    const user = auth.currentUser;
    if (!user) {
        console.log('No user logged in.');
        return;
    }
    
    console.log('Current user:', user.uid);
    console.log('Today\'s date string:', getTodayDateString());
    console.log('Expected document ID:', `${user.uid}_${getTodayDateString()}`);
    
    try {
        const docRef = doc(db, 'daily_entries', `${user.uid}_${getTodayDateString()}`);
        const docSnap = await getDoc(docRef);        
        if (docSnap.exists()) {
            console.log('Document found:', docSnap.data());
        } else {
            console.log('No document found for today.');
        }
    } catch (error) {
        console.error('Error checking document:', error);
    }
};
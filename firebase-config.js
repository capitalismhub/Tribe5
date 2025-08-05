// Import the functions you need from the SDKs
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBGdH_t2F8Db4V3Qql2blN-amkrVDhgle4",
  authDomain: "tribe5tracker.firebaseapp.com",
  projectId: "tribe5tracker",
  storageBucket: "tribe5tracker.firebasestorage.app",
  messagingSenderId: "307601007254",
  appId: "1:307601007254:web:766762cca7d08f917918b7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export the services you'll need
export const auth = getAuth(app);
export const db = getFirestore(app);
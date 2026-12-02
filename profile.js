import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyDQwmPzh2ORJUVdakM9Y-4FwlaDpfFJkao",
    authDomain: "spring-9059c.firebaseapp.com",
    projectId: "spring-9059c",
    storageBucket: "spring-9059c.firebasestorage.app",
    messagingSenderId: "332798257686",
    appId: "1:332798257686:web:e6779e7cd846de5870e337"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Kick user back to login page if they aren't signed in
onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
  } else {
    console.log("Logged in as:", user.email);
  }
});
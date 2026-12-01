import { initializeApp } from "https://gstatic.com";
import { getAuth, onAuthStateChanged, signOut } from "https://gstatic.com";

const firebaseConfig = { /* Same config as above */ };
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
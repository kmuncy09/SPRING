import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword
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

const showForm = document.querySelector(".continue");
const formLogIn = document.querySelector(".logIn");
const formCreateAccount = document.querySelector(".createAnAccount");
const backToLogin = document.querySelector(".backToLogin");

formLogIn.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = formLogIn.querySelector('[name="email"]').value.trim();
    const password = formLogIn.querySelector('[name="password"]').value;
    const message = formLogIn.querySelector(".message");

    try {
        await signInWithEmailAndPassword(auth, email, password);
        window.location.href = "profile.html";
    } catch (error) {
        message.textContent = "Invalid email or password.";
    }
});

formCreateAccount.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = formCreateAccount.querySelector('[name="email"]').value.trim();
    const password = formCreateAccount.querySelector('[name="password"]').value;
    const passwordConfirm = formCreateAccount.querySelector('[name="passwordConfirm"]').value;
    const message = formCreateAccount.querySelector(".message");

    if (password !== passwordConfirm) {
        message.textContent = "Passwords do not match.";
        return;
    }

    try {
        const formData = new FormData(formCreateAccount);
        const savedData = Object.fromEntries(formData.entries());
        localStorage.setItem("springProfile", JSON.stringify(savedData));

        await createUserWithEmailAndPassword(auth, email, password);
        window.location.href = "profile.html";
    } catch (error) {
        message.textContent = error.message;
    }
});

showForm.addEventListener("click", (event) => {
    event.preventDefault();
    formCreateAccount.style.display = "block";
    formLogIn.style.display = "none";
});

backToLogin.addEventListener("click", (event) => {
    event.preventDefault();
    formCreateAccount.style.display = "none";
    formLogIn.style.display = "block";
});

const previousButton = document.querySelector(".previous");
const nextButton = document.querySelector(".next");
const track = document.querySelector(".carousel-track");
const slides = document.querySelectorAll(".carousel-slide");
let currentIndex = 0;
const totalSlides = slides.length;

if (nextButton) {
    nextButton.addEventListener("click", (event) => {
        event.preventDefault();
        if (currentIndex < totalSlides - 1) {
            currentIndex++;
        } else {
            currentIndex = 0;
        }
        updateCarousel();
    });
}

if (previousButton) {
    previousButton.addEventListener("click", (event) => {
        event.preventDefault();
        if (currentIndex > 0) {
            currentIndex--;
        } else {
            currentIndex = totalSlides - 1;
        }
        updateCarousel();
    });
}

const showForm = document.querySelector(".continue");
const formLogIn = document.querySelector(".logIn");
const formCreateAccount = document.querySelector(".createAnAccount");
const backToLogin = document.querySelector(".backToLogin");
let savedData = {};
formLogIn.addEventListener('submit', function(event){
    event.preventDefault();
    const formData = new FormData(formLogIn);
    savedData = Object.fromEntries(formData.entries()); 
});
formCreateAccount.addEventListener('submit', function(event){
    event.preventDefault();
    const formData = new FormData(formCreateAccount);
    savedData = Object.fromEntries(formData.entries());
    localStorage.setItem('username', JSON.stringify(dataObject));
    localStorage.setItem('job', JSON.stringify(dataObject));
    localStorage.setItem('focus', JSON.stringify(dataObject));
    localStorage.setItem('problem', JSON.stringify(dataObject));
});
function getSavedUser () {
    const rawData = localStorage.getItem('username');
    if (rawData) {
        const parsedData = JSON.parse(rawData);
    }
    const rawData1 = localStorage.getItem('job');
    if (rawData1) {
        const parsedData = JSON.parse(rawData1);
    }
    const rawData2 = localStorage.getItem('focus');
    if (rawData2) {
        const parsedData = JSON.parse(rawData2);
    }
    const rawData3 = localStorage.getItem('problem');
    if (rawData3) {
        const parsedData = JSON.parse(rawData3);
    }
}
showForm.addEventListener("click", function(){
    formCreateAccount.style.display="block";
    formLogIn.style.display="none";
});
backToLogin.addEventListener("click"), function(){
    formCreateAccount.style.display="none";
    formLogIn.style.display="block";
}
getSavedUser();
let previousButton = document.querySelector(".previous");
let nextButton = document.querySelector(".next");
const track = document.querySelector(".carousel-track");
let slides = document.querySelectorAll(".carousel-slide");

let currentIndex = 0;
let totalSlides = slides.length;

function updateCarousel() {
    if (track) {
        track.style.transform = `translateX(-${currentIndex * 100}%)`};
}
if (nextButton) {
    nextButton.addEventListener('click', function(){
    if (currentIndex < totalSlides - 1) {
        currentIndex++;
    } else {
        currentIndex = 0;
    }
    updateCarousel();
})};
if (previousButton) {
    previousButton.addEventListener('click', function () {
    if (currentIndex > 0) {
        currentIndex--;
    } else {
        currentIndex = totalSlides - 1;
    }
    updateCarousel();
})};

const openLetterBtn = document.getElementById("openLetterBtn");
const openLetterCta = document.getElementById("openLetterCta");
const speechBubble = document.getElementById("speechBubble");
const letterOverlay = document.getElementById("letterOverlay");
const letterBackdrop = document.getElementById("letterBackdrop");
const stepBackBtn = document.getElementById("stepBackBtn");
const secondLetterBtn = document.getElementById("secondLetterBtn");
const goSecondFromModalBtn = document.getElementById("goSecondFromModalBtn");
const portalCurtain = document.getElementById("portalCurtain");
const ambientLayer = document.getElementById("ambientLayer");

/* Create gentle floating hearts & petals in the background */
function spawnAmbientParticles() {
  const symbols = ["♡", "♥", "✿", "✦", "·"];
  const count = 20;

  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "ambient-particle";
    el.textContent = symbols[i % symbols.length];

    const size = 12 + Math.random() * 14;
    const left = Math.random() * 100;
    const duration = 9 + Math.random() * 11;
    const delay = -Math.random() * duration;
    const sway = `${(Math.random() - 0.5) * 80}px`;

    el.style.left = `${left}%`;
    el.style.fontSize = `${size}px`;
    el.style.animationDuration = `${duration}s`;
    el.style.animationDelay = `${delay}s`;
    el.style.setProperty("--sway", sway);
    el.style.color = i % 2 === 0 ? "#ff9ec7" : "#ffc2dc";

    ambientLayer.appendChild(el);
  }
}

/* Open the Sorry letter modal */
function openSorryLetter() {
  letterOverlay.classList.add("is-open");
  letterOverlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  stepBackBtn.focus({ preventScroll: true });
}

/* Close the Sorry letter modal and step back to the cute character page */
function stepBackToCharacter() {
  letterOverlay.classList.remove("is-open");
  letterOverlay.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  openLetterCta.focus({ preventScroll: true });
}

/* Smooth glowing transition to the second page (3D falling-letter heart) */
function openSecondLetterPage() {
  portalCurtain.classList.add("is-active");
  portalCurtain.setAttribute("aria-hidden", "false");
  window.setTimeout(() => {
    window.location.href = "heart.html";
  }, 620);
}

/* Helper for keyboard activation on SVG/div buttons */
function bindActivate(element, handler) {
  if (!element) return;
  element.addEventListener("click", handler);
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handler();
    }
  });
}

bindActivate(openLetterBtn, openSorryLetter);
bindActivate(speechBubble, openSorryLetter);
openLetterCta.addEventListener("click", openSorryLetter);

stepBackBtn.addEventListener("click", stepBackToCharacter);
letterBackdrop.addEventListener("click", stepBackToCharacter);

secondLetterBtn.addEventListener("click", openSecondLetterPage);
goSecondFromModalBtn.addEventListener("click", openSecondLetterPage);

/* Close with Escape key */
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && letterOverlay.classList.contains("is-open")) {
    stepBackToCharacter();
  }
});

spawnAmbientParticles();

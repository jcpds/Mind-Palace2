import logoImage from "./assets/logo.png";
import clarity from "./assets/Clarity.png";

export const createStartupView = (options = {}) => {
  const { onLogin, defaultDeveloperPassthrough = false } = options;
  const contentContainer = document.getElementById("content");
  contentContainer.innerHTML = "";

  const header = document.createElement("header");
  header.classList.add("site-header");

  const logoContainer = document.createElement("div");
  logoContainer.classList.add("logo-container");
  const logoIcon = document.createElement("img");
  logoIcon.classList.add("logo-icon");
  logoIcon.src = logoImage;
  logoContainer.appendChild(logoIcon);
  const logoText = document.createElement("span");
  logoText.classList.add("logo-text");
  logoText.textContent = "MindTrack";
  logoContainer.appendChild(logoText);

  const navRight = document.createElement("nav");
  navRight.classList.add("nav-right");

  const aboutLink = document.createElement("div");
  aboutLink.classList.add("nav-item");
  aboutLink.textContent = "About";

  const roleSelect = document.createElement("select");
  roleSelect.classList.add("role-select");
  [
    { value: "client", label: "Client" },
    { value: "therapist", label: "Therapist" },
    { value: "admin", label: "Admin" },
  ].forEach((r) => {
    const opt = document.createElement("option");
    opt.value = r.value;
    opt.textContent = r.label;
    roleSelect.appendChild(opt);
  });
  roleSelect.value = "client";

  const passthroughLabel = document.createElement("label");
  passthroughLabel.classList.add("passthrough-toggle");
  const passthroughCheckbox = document.createElement("input");
  passthroughCheckbox.type = "checkbox";
  passthroughCheckbox.checked = defaultDeveloperPassthrough;
  const passthroughText = document.createElement("span");
  passthroughText.textContent = "developer passthrough";
  passthroughLabel.appendChild(passthroughCheckbox);
  passthroughLabel.appendChild(passthroughText);

  const fireLogin = () => {
    if (onLogin) {
      onLogin(roleSelect.value, { developerPassthrough: passthroughCheckbox.checked });
    }
  };

  const signInLink = document.createElement("div");
  signInLink.classList.add("nav-item");
  signInLink.textContent = "Sign In";
  signInLink.addEventListener("click", fireLogin);

  navRight.appendChild(aboutLink);
  navRight.appendChild(roleSelect);
  const roleHint = document.createElement("span");
  roleHint.classList.add("nav-item");
  roleHint.style.opacity = "0.75";
  roleHint.style.fontSize = "0.8rem";
  roleHint.textContent = "";
  navRight.appendChild(roleHint);
  navRight.appendChild(passthroughLabel);
  navRight.appendChild(signInLink);

  header.appendChild(logoContainer);
  header.appendChild(navRight);

  const main = document.createElement("main");
  main.classList.add("hero-section");

  const heroTextContainer = document.createElement("div");
  heroTextContainer.classList.add("hero-text");

  const heroTitle = document.createElement("h1");
  heroTitle.classList.add("hero-title");
  heroTitle.textContent = "Track Your Peace";

  const heroBody = document.createElement("div");
  heroBody.classList.add("hero-body");
  heroBody.textContent = "In an era of digital noise, your mental clarity is your greatest asset. Start your journey today.";

  const heroSignUpBtn = document.createElement("button");
  heroSignUpBtn.classList.add("btn-signup-large");
  heroSignUpBtn.textContent = "Sign Up Today";
  heroSignUpBtn.addEventListener("click", fireLogin);

  heroTextContainer.appendChild(heroTitle);
  heroTextContainer.appendChild(heroBody);
  heroTextContainer.appendChild(heroSignUpBtn);

  const heroImageContainer = document.createElement("div");
  heroImageContainer.classList.add("hero-image-container");
  const massiveImg = document.createElement("img");
  massiveImg.classList.add("massive-img");
  massiveImg.src = clarity;
  heroImageContainer.appendChild(massiveImg);
  main.appendChild(heroTextContainer);
  main.appendChild(heroImageContainer);

  const footer = document.createElement("footer");
  footer.classList.add("benefits-footer");
  const benefitsGrid = document.createElement("div");
  benefitsGrid.classList.add("benefits-grid");

  const addCard = (title, text) => {
    const c = document.createElement("div");
    c.classList.add("benefit-card");
    c.innerHTML = `<h3>${title}</h3><div>${text}</div>`;
    benefitsGrid.appendChild(c);
  };
  addCard("Digital Detox", "Modern life is loud. Tracking helps you find the quiet moments that matter.");
  addCard("Pattern Recognition", "Identify triggers before they become trends in your daily routine.");
  addCard("Mindful Habits", "Build a sustainable practice of checking in with yourself every single day.");

  footer.appendChild(benefitsGrid);

  contentContainer.appendChild(header);
  contentContainer.appendChild(main);
  contentContainer.appendChild(footer);
};

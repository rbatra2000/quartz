document.addEventListener("nav", () => {
  const article = document.querySelector("article")
  const marker = document.getElementById("experimental-mode-marker")
  if (article) {
    if (marker) {
      article.classList.add("experimental-mode")
    } else {
      article.classList.remove("experimental-mode")
    }
  }
})

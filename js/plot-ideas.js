(function () {
    const carousel = document.getElementById("plot-carousel");
    if (!carousel) return;

    const slides = Array.from(carousel.querySelectorAll(".plot-interest-slide"));
    const dots = Array.from(carousel.querySelectorAll(".plot-carousel-dots button"));
    const previousButton = document.getElementById("plot-carousel-previous");
    const nextButton = document.getElementById("plot-carousel-next");
    const toggleButton = document.getElementById("plot-carousel-toggle");
    const count = document.getElementById("plot-carousel-current");
    const progress = carousel.querySelector(".plot-carousel-progress span");

    if (!slides.length || dots.length !== slides.length || !previousButton || !nextButton ||
        !toggleButton || !count || !progress) {
        return;
    }

    const rotationDuration = 7000;
    const reducedMotion = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let activeIndex = Math.max(0, slides.findIndex(function (slide) {
        return slide.classList.contains("is-active");
    }));
    let paused = Boolean(reducedMotion);
    let rotationTimer;

    function resetProgress() {
        progress.classList.remove("is-running");
        void progress.offsetWidth;
        if (!paused) progress.classList.add("is-running");
    }

    function stopRotation() {
        window.clearInterval(rotationTimer);
        rotationTimer = undefined;
    }

    function startRotation() {
        stopRotation();
        if (paused) return;
        resetProgress();
        rotationTimer = window.setInterval(function () {
            showSlide(activeIndex + 1);
        }, rotationDuration);
    }

    function updateSlide() {
        slides.forEach(function (slide, index) {
            const isActive = index === activeIndex;
            slide.classList.toggle("is-active", isActive);
            slide.setAttribute("aria-hidden", String(!isActive));
            slide.setAttribute("aria-label", (index + 1) + " of " + slides.length);
            dots[index].setAttribute("aria-pressed", String(isActive));
        });

        count.textContent = String(activeIndex + 1).padStart(2, "0");
    }

    function showSlide(index) {
        activeIndex = (index + slides.length) % slides.length;
        updateSlide();
        startRotation();
    }

    function setPaused(shouldPause) {
        paused = shouldPause;
        carousel.classList.toggle("is-paused", paused);
        toggleButton.textContent = paused ? "Play" : "Pause";
        toggleButton.setAttribute(
            "aria-label",
            paused ? "Resume automatic slide changes" : "Pause automatic slide changes"
        );

        if (paused) {
            stopRotation();
        } else {
            startRotation();
        }
    }

    previousButton.addEventListener("click", function () {
        showSlide(activeIndex - 1);
    });

    nextButton.addEventListener("click", function () {
        showSlide(activeIndex + 1);
    });

    dots.forEach(function (dot, index) {
        dot.addEventListener("click", function () {
            showSlide(index);
        });
    });

    toggleButton.addEventListener("click", function () {
        setPaused(!paused);
    });

    carousel.addEventListener("mouseenter", function () {
        setPaused(true);
    });

    carousel.addEventListener("focusin", function (event) {
        if (event.target !== toggleButton) setPaused(true);
    });

    document.addEventListener("visibilitychange", function () {
        if (document.hidden) setPaused(true);
    });

    updateSlide();
    setPaused(paused);
})();

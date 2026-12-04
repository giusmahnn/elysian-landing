(function () {
  "use strict";

  const projectId = "d3baxh6w";
  const dataset = "production";
  const apiVersion = "2024-01-01";
  const apiEndpoint = `https://${projectId}.apicdn.sanity.io/v${apiVersion}/data/query/${dataset}`;
  const galleryQuery = `*[
    _type == "galleryEvent" &&
    defined(category) &&
    defined(coverImage.asset)
  ] | order(_updatedAt desc, eventDate desc, _createdAt desc) {
    _updatedAt,
    _createdAt,
    title,
    eventDate,
    category,
    location,
    coverImage { "url": asset->url, alt },
    description,
    images[] { "url": asset->url, alt, caption }
  }`;
  const $ = (selector, context = document) => context.querySelector(selector);
  let categories = [];
  let lastTrigger = null;

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function categorySlug(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }

  function imageUrl(image, width) {
    if (!image || !image.url) return "";
    const url = new URL(image.url);
    if (url.protocol !== "https:" || url.hostname !== "cdn.sanity.io") {
      throw new Error("Sanity returned an unexpected gallery image URL.");
    }
    url.searchParams.set("w", String(width));
    url.searchParams.set("auto", "format");
    url.searchParams.set("fit", "max");
    return url.href;
  }

  function formatDate(value) {
    if (!value) return "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00+01:00`)
      : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Africa/Lagos",
    }).format(date);
  }

  async function fetchGallery() {
    const url = new URL(apiEndpoint);
    url.searchParams.set("query", galleryQuery);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Sanity request failed (${response.status}).`);
    const result = await response.json();
    if (result.error) {
      throw new Error(result.error.description || "Sanity could not return the gallery.");
    }
    return result.result;
  }

  function setStatus(element, message, retry) {
    element.replaceChildren(document.createTextNode(message));
    if (retry) {
      const button = document.createElement("button");
      button.className = "journal-retry";
      button.type = "button";
      button.textContent = "Try again";
      button.addEventListener("click", retry, { once: true });
      element.append(" ", button);
    }
  }

  function photosForEvent(event) {
    return [event.coverImage, ...(Array.isArray(event.images) ? event.images : [])]
      .filter((photo) => photo && photo.url)
      .filter((photo, index, list) => list.findIndex((item) => item.url === photo.url) === index);
  }

  function groupEvents(events) {
    if (!Array.isArray(events)) throw new Error("Sanity returned an unexpected gallery response.");
    const grouped = new Map();
    events.forEach((event) => {
      const title = String(event.category || "Elysian moments").trim();
      const slug = categorySlug(title);
      if (!slug) return;
      if (!grouped.has(slug)) {
        grouped.set(slug, { title, slug, events: [], updatedAt: "" });
      }
      const category = grouped.get(slug);
      category.events.push(event);
      if (event._updatedAt && event._updatedAt > category.updatedAt) {
        category.updatedAt = event._updatedAt;
      }
    });

    return [...grouped.values()]
      .map((category) => ({
        ...category,
        events: category.events.sort((a, b) => String(b._updatedAt || "").localeCompare(String(a._updatedAt || ""))),
      }))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  function categoryPhotoCount(category) {
    return category.events.reduce((count, event) => count + photosForEvent(event).length, 0);
  }

  function renderHomeCard(category) {
    const event = category.events[0];
    const href = `/gallery/#${encodeURIComponent(category.slug)}`;
    const title = escapeHtml(category.title);
    const cover = imageUrl(event.coverImage, 800);
    const alt = escapeHtml(event.coverImage?.alt || event.title || category.title);
    const photoCount = categoryPhotoCount(category);
    const updated = formatDate(category.updatedAt);

    return `<a class="journal-home-card gallery-home-card" href="${href}">
      <span class="gallery-home-image">
        <img src="${escapeHtml(cover)}" alt="${alt}" loading="lazy" decoding="async">
        <span class="gallery-photo-count">${photoCount} ${photoCount === 1 ? "photo" : "photos"}</span>
      </span>
      <div class="journal-home-card-copy">
        <span class="journal-eyebrow">Gallery</span>
        <h3>${title}</h3>
        ${updated ? `<time datetime="${escapeHtml(category.updatedAt)}">Updated ${escapeHtml(updated)}</time>` : ""}
      </div>
    </a>`;
  }

  function renderCategoryCard(category) {
    const event = category.events[0];
    const cover = imageUrl(event.coverImage, 850);
    const alt = escapeHtml(event.coverImage?.alt || event.title || category.title);
    const eventCount = category.events.length;
    const photoCount = categoryPhotoCount(category);
    const description = event.description ? `<p>${escapeHtml(event.description)}</p>` : "";

    return `<a class="gallery-category-card" href="/gallery/#${encodeURIComponent(category.slug)}"
      data-gallery-category="${escapeHtml(category.slug)}"
      aria-haspopup="dialog" aria-label="View ${escapeHtml(category.title)} photos">
      <span class="gallery-category-image">
        <img src="${escapeHtml(cover)}" alt="${alt}" loading="lazy" decoding="async">
        <span class="gallery-photo-count">${photoCount} ${photoCount === 1 ? "photo" : "photos"}</span>
      </span>
      <div class="gallery-category-copy">
        <span class="gallery-category-meta">${eventCount} ${eventCount === 1 ? "event" : "events"}</span>
        <span class="gallery-category-title">${escapeHtml(category.title)}</span>
        ${description}
      </div>
    </a>`;
  }

  function renderPhoto(photo, event, index) {
    const src = imageUrl(photo, 1000);
    const fullSize = imageUrl(photo, 2200);
    const alt = escapeHtml(photo.alt || `${event.title || "Elysian event"} — photo ${index + 1}`);
    const caption = photo.caption ? `<figcaption>${escapeHtml(photo.caption)}</figcaption>` : "";
    return `<figure class="gallery-photo">
      <a href="${escapeHtml(fullSize)}" target="_blank" rel="noopener noreferrer"
        aria-label="Open full-size image: ${alt}">
        <img src="${escapeHtml(src)}" alt="${alt}" loading="lazy" decoding="async">
      </a>
      ${caption}
    </figure>`;
  }

  function renderCategoryContents(category) {
    return category.events.map((event) => {
      const date = formatDate(event.eventDate);
      const location = event.location ? `<span>${escapeHtml(event.location)}</span>` : "";
      const description = event.description ? `<p>${escapeHtml(event.description)}</p>` : "";
      return `<section class="gallery-dialog-event">
        <header class="gallery-dialog-event-heading">
          <div>
            <h3>${escapeHtml(event.title || category.title)}</h3>
            <p>${date ? `<time datetime="${escapeHtml(event.eventDate)}">${escapeHtml(date)}</time>` : ""}
              ${date && location ? '<span aria-hidden="true">·</span>' : ""} ${location}</p>
          </div>
          ${description}
        </header>
        <div class="gallery-dialog-grid">${photosForEvent(event)
          .map((photo, index) => renderPhoto(photo, event, index))
          .join("")}</div>
      </section>`;
    }).join("");
  }

  function setHash(slug) {
    history.replaceState(history.state, "", `${location.pathname}${location.search}#${encodeURIComponent(slug)}`);
  }

  function clearHash() {
    if (location.hash) history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  }

  function openCategory(slug, trigger) {
    const category = categories.find((item) => item.slug === slug);
    const dialog = $("#gallery-dialog");
    if (!category || !dialog) return;
    lastTrigger = trigger || document.activeElement;
    $("#gallery-dialog-title").textContent = category.title;
    $("#gallery-dialog-content").innerHTML = renderCategoryContents(category);
    if (!dialog.open) dialog.showModal();
    setHash(category.slug);
    $("#gallery-dialog-close").focus();
  }

  function openCategoryFromHash() {
    let slug;
    try {
      slug = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (slug) {
      const trigger = Array.from(document.querySelectorAll("[data-gallery-category]"))
        .find((button) => button.dataset.galleryCategory === slug);
      openCategory(slug, trigger);
    }
  }

  function renderGallery(events) {
    categories = groupEvents(events);
    const homeTarget = $("#gallery-home-events");
    const homeStatus = $("#gallery-home-status");
    const listTarget = $("#gallery-events-list");
    const listStatus = $("#gallery-list-status");

    if (categories.length === 0) {
      if (homeStatus) setStatus(homeStatus, "New moments from Elysian will appear here soon.");
      if (listStatus) setStatus(listStatus, "New moments from Elysian will appear here soon.");
      return;
    }

    if (homeTarget && homeStatus) {
      const latestCategories = categories.slice(0, 5);
      homeTarget.classList.toggle("is-sparse", latestCategories.length < 5);
      homeTarget.classList.toggle("is-single", latestCategories.length === 1);
      homeTarget.style.setProperty("--post-count", String(latestCategories.length));
      homeTarget.innerHTML = latestCategories.map(renderHomeCard).join("");
      homeTarget.hidden = false;
      homeStatus.hidden = true;
    }
    if (listTarget && listStatus) {
      listTarget.innerHTML = categories.map(renderCategoryCard).join("");
      listTarget.hidden = false;
      listStatus.hidden = true;
      openCategoryFromHash();
    }
  }

  async function loadGallery() {
    const homeTarget = $("#gallery-home-events");
    const listTarget = $("#gallery-events-list");
    if (!homeTarget && !listTarget) return;
    try {
      renderGallery(await fetchGallery());
    } catch {
      const retry = () => loadGallery();
      const homeStatus = $("#gallery-home-status");
      const listStatus = $("#gallery-list-status");
      if (homeStatus) setStatus(homeStatus, "Sorry, we couldn't load the gallery right now. Please try again in a moment.", retry);
      if (listStatus) setStatus(listStatus, "Sorry, we couldn't load the gallery right now. Please try again in a moment.", retry);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const dialog = $("#gallery-dialog");
    if (dialog) {
      $("#gallery-dialog-close").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", () => {
        clearHash();
        if (lastTrigger && lastTrigger.isConnected) lastTrigger.focus();
      });
      $("#gallery-events-list").addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-gallery-category]");
        if (trigger) {
          event.preventDefault();
          openCategory(trigger.dataset.galleryCategory, trigger);
        }
      });
      window.addEventListener("hashchange", () => {
        if (location.hash) openCategoryFromHash();
        else if (dialog.open) dialog.close();
      });
    }
    loadGallery();
  });
})();

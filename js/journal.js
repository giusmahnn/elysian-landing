(function () {
  "use strict";

  const projectId = "d3baxh6w";
  const dataset = "production";
  const apiVersion = "2024-01-01";
  const apiEndpoint = `https://${projectId}.apicdn.sanity.io/v${apiVersion}/data/query/${dataset}`;
  const postsQuery = `*[
    _type == "journalPost" &&
    defined(slug.current) &&
    defined(publishedAt) &&
    dateTime(publishedAt) <= dateTime(now())
  ] | order(publishedAt desc) {
    title,
    "slug": slug.current,
    category,
    publishedAt,
    excerpt,
    coverImage { "url": asset->url, alt }
  }`;
  const postQuery = `*[
    _type == "journalPost" &&
    slug.current == $slug &&
    defined(publishedAt) &&
    dateTime(publishedAt) <= dateTime(now())
  ][0] {
    title,
    "slug": slug.current,
    category,
    publishedAt,
    excerpt,
    coverImage { "url": asset->url, alt },
    body[] {
      ...,
      _type == "image" => { "url": asset->url, alt, caption }
    }
  }`;
  const $ = (selector, context = document) => context.querySelector(selector);

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function postSlug(value) {
    const slug = String(value || "");
    if (!/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(slug)) {
      throw new Error("This post has an invalid URL slug.");
    }
    return slug;
  }

  function imageUrl(image, width) {
    if (!image || !image.url) return "";
    const url = new URL(image.url);
    if (url.protocol !== "https:" || url.hostname !== "cdn.sanity.io") {
      throw new Error("Sanity returned an unexpected image URL.");
    }
    url.searchParams.set("w", String(width));
    url.searchParams.set("auto", "format");
    url.searchParams.set("fit", "max");
    return url.href;
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error("A post has an invalid publish date.");
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Africa/Lagos",
    }).format(date);
  }

  function categoryLabel(category) {
    if (!category) return "Journal";
    return category.charAt(0).toUpperCase() + category.slice(1);
  }

  async function fetchSanity(query, params = {}) {
    const url = new URL(apiEndpoint);
    url.searchParams.set("query", query);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(`$${key}`, JSON.stringify(value)));
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Sanity request failed (${response.status}).`);
    const result = await response.json();
    if (result.error) throw new Error(result.error.description || "Sanity could not return the requested posts.");
    return result.result;
  }

  function loadErrorMessage(label) {
    return `Sorry, we couldn't load ${label.toLowerCase()} right now. Please try again in a moment.`;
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

  function renderCard(post, home = false) {
    const slug = postSlug(post.slug);
    const href = `/blog/post.html?slug=${encodeURIComponent(slug)}`;
    const title = escapeHtml(post.title || "Elysian Journal");
    const category = escapeHtml(categoryLabel(post.category));
    const date = escapeHtml(formatDate(post.publishedAt));
    const image = imageUrl(post.coverImage, home ? 700 : 900);
    const imageAlt = escapeHtml(post.coverImage?.alt || post.title || "");
    const imageMarkup = image
      ? `<div${home ? "" : ' class="journal-card-image"'}><img src="${escapeHtml(image)}" alt="${imageAlt}" loading="lazy" decoding="async"></div>`
      : "";

    if (home) {
      return `<a class="journal-home-card" href="${href}">
        ${imageMarkup}
        <div class="journal-home-card-copy">
          <span class="journal-eyebrow">${category}</span>
          <h3>${title}</h3>
          <time datetime="${escapeHtml(post.publishedAt)}">${date}</time>
        </div>
      </a>`;
    }

    return `<article class="journal-card">
      <a href="${href}" aria-label="Read ${title}">${imageMarkup}</a>
      <div class="journal-card-copy">
        <div class="journal-card-meta">
          <span class="journal-eyebrow">${category}</span><span aria-hidden="true">·</span>
          <time datetime="${escapeHtml(post.publishedAt)}">${date}</time>
        </div>
        <h2><a href="${href}">${title}</a></h2>
        ${post.excerpt ? `<p class="journal-card-excerpt">${escapeHtml(post.excerpt)}</p>` : ""}
        <a class="journal-read-link" href="${href}">Read the story <span aria-hidden="true">→</span></a>
      </div>
    </article>`;
  }

  function renderPosts(posts, target, status, home = false) {
    if (!Array.isArray(posts)) throw new Error("Sanity returned an unexpected posts response.");
    if (posts.length === 0) {
      setStatus(status, "New stories from Elysian will appear here as soon as they are published.");
      return;
    }
    if (home) {
      target.classList.toggle("is-sparse", posts.length < 5);
      target.style.setProperty("--post-count", String(posts.length));
    }
    target.innerHTML = posts.map((post) => renderCard(post, home)).join("");
    target.hidden = false;
    status.hidden = true;
  }

  function renderLink(href, content) {
    let url;
    try {
      url = new URL(href, window.location.origin);
    } catch {
      return content;
    }
    if (!["https:", "http:", "mailto:"].includes(url.protocol)) return content;
    const external = url.protocol === "https:" || url.protocol === "http:";
    return `<a href="${escapeHtml(url.href)}"${external ? ' rel="noopener noreferrer"' : ""}>${content}</a>`;
  }

  function renderBlock(block) {
    const markDefinitions = new Map((block.markDefs || []).map((mark) => [mark._key, mark]));
    const text = (block.children || []).map((child) => {
      let output = escapeHtml(child.text);
      (child.marks || []).forEach((mark) => {
        if (mark === "strong") output = `<strong>${output}</strong>`;
        else if (mark === "em") output = `<em>${output}</em>`;
        else if (mark === "code") output = `<code>${output}</code>`;
        else {
          const definition = markDefinitions.get(mark);
          if (definition?._type === "link" && definition.href) {
            output = renderLink(definition.href, output);
          }
        }
      });
      return output;
    }).join("");

    if (!text.trim()) return "";
    if (block.style === "h2") return `<h2>${text}</h2>`;
    if (block.style === "h3") return `<h3>${text}</h3>`;
    if (block.style === "blockquote") return `<blockquote>${text}</blockquote>`;
    return `<p>${text}</p>`;
  }

  function renderBody(body) {
    if (!Array.isArray(body) || body.length === 0) {
      return "<p class=\"journal-no-body\">The full story is being prepared. Please check back soon.</p>";
    }
    return body.map((block) => {
      if (block._type === "block") return renderBlock(block);
      if (block._type === "image") {
        const src = imageUrl(block, 1200);
        if (!src) return "";
        return `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt || "")}" loading="lazy" decoding="async">${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ""}</figure>`;
      }
      return "";
    }).join("");
  }

  function updateMeta(post, image) {
    const title = `${post.title} | Elysian Farms & Resort`;
    const description = post.excerpt || `${post.title} — from the Elysian Farms & Resort Journal.`;
    const canonical = new URL(window.location.href);
    canonical.hash = "";
    canonical.search = `?slug=${encodeURIComponent(postSlug(post.slug))}`;
    const url = canonical.href;
    document.title = title;
    $('meta[name="description"]').content = description;
    $('link[rel="canonical"]').href = url;
    $('meta[property="og:type"]').content = "article";
    $('meta[property="og:title"]').content = title;
    $('meta[property="og:description"]').content = description;
    $('meta[property="og:url"]').content = url;
    $('meta[property="og:image"]').content = image || $('meta[property="og:image"]').content;
    $('meta[name="twitter:title"]').content = title;
    $('meta[name="twitter:description"]').content = description;
    $('meta[name="twitter:image"]').content = image || $('meta[property="og:image"]').content;

    const structuredData = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description,
      datePublished: new Date(post.publishedAt).toISOString(),
      dateModified: new Date(post.publishedAt).toISOString(),
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      author: { "@type": "Organization", name: "Elysian Farms & Resort" },
      publisher: { "@type": "Organization", name: "Elysian Farms & Resort" },
      ...(image ? { image: [image] } : {}),
    };
    let script = $('script[type="application/ld+json"]');
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      document.head.append(script);
    }
    script.textContent = JSON.stringify(structuredData).replace(/</g, "\\u003c");
  }

  async function loadHomePosts() {
    const target = $("#journal-home-posts");
    const status = $("#journal-home-status");
    if (!target || !status) return;
    try {
      const posts = await fetchSanity(postsQuery);
      renderPosts(posts.slice(0, 5), target, status, true);
    } catch {
      setStatus(status, loadErrorMessage("The latest stories"), loadHomePosts);
    }
  }

  async function loadPostList() {
    const target = $("#journal-posts");
    const status = $("#journal-list-status");
    if (!target || !status) return;
    try {
      const posts = await fetchSanity(postsQuery);
      renderPosts(posts, target, status);
      if (posts.length) {
        const blogData = {
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "The Elysian Journal",
          url: "https://elysianfarmsandresort.agrolocale.com/blog/",
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            url: `${window.location.origin}/blog/post.html?slug=${encodeURIComponent(postSlug(post.slug))}`,
            datePublished: post.publishedAt,
          })),
        };
        let script = $('script[type="application/ld+json"]');
        if (!script) {
          script = document.createElement("script");
          script.type = "application/ld+json";
          document.head.append(script);
        }
        script.textContent = JSON.stringify(blogData).replace(/</g, "\\u003c");
      }
    } catch {
      setStatus(status, loadErrorMessage("Stories"), loadPostList);
    }
  }

  async function loadPost() {
    const article = $("#journal-article");
    const status = $("#journal-article-status");
    if (!article || !status) return;
    const slug = new URLSearchParams(window.location.search).get("slug");
    if (!slug) {
      setStatus(status, "No story was selected. Return to the Journal to choose a post.", () => {
        window.location.href = "/blog/";
      });
      return;
    }
    try {
      const post = await fetchSanity(postQuery, { slug });
      if (!post) {
        setStatus(status, "This story is not available. It may have been unpublished.", () => {
          window.location.href = "/blog/";
        });
        return;
      }
      const cover = imageUrl(post.coverImage, 1600);
      const category = escapeHtml(categoryLabel(post.category));
      const date = escapeHtml(formatDate(post.publishedAt));
      const title = escapeHtml(post.title || "Elysian Journal");
      article.innerHTML = `<div class="journal-article-top">
        <nav class="journal-breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a><span aria-hidden="true">/</span><a href="/blog/">Journal</a>
          <span aria-hidden="true">/</span><span aria-current="page">${category}</span>
        </nav>
        <p class="journal-kicker">${category}</p>
        <h1>${title}</h1>
        ${post.excerpt ? `<p class="journal-article-excerpt">${escapeHtml(post.excerpt)}</p>` : ""}
        <time class="journal-article-date" datetime="${escapeHtml(post.publishedAt)}">${date}</time>
      </div>
      ${cover ? `<figure class="journal-article-cover"><img src="${escapeHtml(cover)}" alt="${escapeHtml(post.coverImage?.alt || post.title || "")}" fetchpriority="high" decoding="async"></figure>` : ""}
      <div class="journal-article-content">${renderBody(post.body)}</div>
      <div class="journal-back-link"><a href="/blog/">← Back to the Journal</a></div>`;
      updateMeta(post, cover);
      article.hidden = false;
      status.hidden = true;
    } catch {
      setStatus(status, loadErrorMessage("This story"), loadPost);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadHomePosts();
    loadPostList();
    loadPost();
  });
})();

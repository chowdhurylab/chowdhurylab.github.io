(function () {
  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderIntro(mount) {
    if (!mount) return;

    mount.innerHTML =
      '<p class="outreach-intro-text">The chance to <span class="outreach-highlight outreach-highlight-teach">teach</span> and <span class="outreach-highlight outreach-highlight-train">train</span> young individuals is a big part of what motivates us.</p>';
  }

  function renderTeaching(list, container) {
    if (!container) return;

    if (!list || !list.length) {
      container.innerHTML = '<p class="outreach-empty">No teaching entries available yet.</p>';
      return;
    }

    container.innerHTML =
      '<div class="teaching-cards">' +
      list
        .map(function (item) {
          return (
            '<a class="teaching-card" href="' +
            escapeHtml(item.link) +
            '" target="_blank" rel="noopener noreferrer">' +
            '  <span class="teaching-card-term">' + escapeHtml(item.term) + '</span>' +
            '  <h3 class="teaching-card-course">' + escapeHtml(item.course) + '</h3>' +
            '  <span class="teaching-card-link">View course ↗</span>' +
            '</a>'
          );
        })
        .join("") +
      '</div>';
  }

  function renderTraining(list, container) {
    if (!container) return;

    if (!list || !list.length) {
      container.innerHTML = '<p class="outreach-empty">No training entries available yet.</p>';
      return;
    }

    var sections = list
      .filter(function (section) {
        return section.participants;
      })
      .map(function (section) {
        return (
          '<section class="training-card">' +
          '  <div class="training-card-header">' +
          (section.year ? '    <span class="training-card-year">' + escapeHtml(section.year) + '</span>' : '') +
          '    <h3 class="training-card-title">' + escapeHtml(section.program) + '</h3>' +
          '  </div>' +
          '  <div class="training-participants">' +
          (section.participants || [])
            .map(function (participant) {
              return (
                '<article class="training-participant">' +
                '  <img class="training-participant-image" src="' + escapeHtml(participant.image) + '" alt="' + escapeHtml(participant.name) + '">' +
                '  <div class="training-participant-copy">' +
                '    <h4>' + escapeHtml(participant.name) + '</h4>' +
                '    <p>' + escapeHtml(participant.role) + '</p>' +
                (participant.year ? '    <p class="training-participant-year">' + escapeHtml(participant.year) + '</p>' : '') +
                (participant.notes
                  ? '    <a class="training-participant-notes" href="' + escapeHtml(participant.notes) + '" target="_blank" rel="noopener noreferrer">Notes ↗</a>'
                  : '') +
                '  </div>' +
                '</article>'
              );
            })
            .join("") +
          '  </div>' +
          '</section>'
        );
      })
      .join("");

    container.innerHTML = sections || '<p class="outreach-empty">No training entries available yet.</p>';
  }

  function externalLink(url, text, className) {
    return (
      '<a class="' + className + '" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(text) + ' ↗</a>'
    );
  }

  function renderAi4iaAward(award) {
    if (!award) return '';

    return (
      '<aside class="ai4ia-award">' +
      '  <img class="ai4ia-award-seal" src="' + escapeHtml(award.image) + '" alt="' + escapeHtml(award.imageAlt || award.label) + '">' +
      '  <div class="ai4ia-award-copy">' +
      '    <span class="ai4ia-eyebrow">Awarded</span>' +
      '    <h3 class="ai4ia-award-title">' + escapeHtml(award.label) + '</h3>' +
      '    <p>' + escapeHtml(award.description) + '</p>' +
      (award.link ? externalLink(award.link, award.linkText || 'Read more', 'ai4ia-link') : '') +
      '  </div>' +
      '</aside>'
    );
  }

  function renderAi4iaEvents(events) {
    if (!events || !events.length) return '';

    return events
      .map(function (event) {
        return (
          '<article class="ai4ia-event">' +
          (event.image
            ? '  <img class="ai4ia-event-image" src="' + escapeHtml(event.image) + '" alt="' + escapeHtml(event.imageAlt || event.title) + '" loading="lazy">'
            : '') +
          '  <div class="ai4ia-event-copy">' +
          '    <span class="ai4ia-eyebrow">' + escapeHtml(event.date) + '</span>' +
          '    <h3 class="ai4ia-event-title">' + escapeHtml(event.title) + '</h3>' +
          '    <p>' + escapeHtml(event.description) + '</p>' +
          (event.link ? externalLink(event.link, event.linkText || 'View session', 'ai4ia-link') : '') +
          '  </div>' +
          '</article>'
        );
      })
      .join("");
  }

  function renderAi4iaSection(program, container) {
    if (!container) return;

    if (!program) {
      container.innerHTML = '<p class="outreach-empty">No AI4IA details available yet.</p>';
      return;
    }

    var highlights = program.highlights && program.highlights.length
      ? '<ul class="ai4ia-list">' +
        program.highlights
          .map(function (line) {
            return '<li>' + escapeHtml(line) + '</li>';
          })
          .join("") +
        '</ul>'
      : '';

    container.innerHTML =
      '<section class="ai4ia-section">' +
      '  <div class="ai4ia-section-header">' +
      '    <span class="outreach-section-kicker ai4ia-kicker">' + escapeHtml(program.name) + '</span>' +
      '    <h2 class="ai4ia-section-title">' + escapeHtml(program.title) + '</h2>' +
      '  </div>' +
      '  <div class="ai4ia-shell">' +
      '    <div class="ai4ia-hero">' +
      '      <div class="ai4ia-hero-copy">' +
      '        <span class="ai4ia-eyebrow">Program overview</span>' +
      '        <p class="ai4ia-summary">' + escapeHtml(program.summary) + '</p>' +
      highlights +
      '      </div>' +
      renderAi4iaAward(program.award) +
      '    </div>' +
      renderAi4iaEvents(program.events) +
      '  </div>' +
      '</section>';
  }

  async function loadOutreach() {
    var introMount = document.getElementById("outreach-intro");
    var teachingContainer = document.getElementById("teaching-container");
    var trainingContainer = document.getElementById("training-container");
    var ai4iaContainer = document.getElementById("ai4ia-section");

    if (!introMount || !teachingContainer || !trainingContainer || !ai4iaContainer) return;

    try {
      var res = await fetch("assets/data/outreach.json");
      var data = await res.json();

      renderIntro(introMount);
      renderTeaching(data.teaching, teachingContainer);
      renderTraining(data.training, trainingContainer);
      renderAi4iaSection(data.ai4ia, ai4iaContainer);
    } catch (err) {
      console.error("Outreach load error:", err);
      introMount.innerHTML = '<p class="outreach-empty">Could not load outreach overview.</p>';
      teachingContainer.innerHTML = '<p class="outreach-empty">Could not load teaching.</p>';
      trainingContainer.innerHTML = '<p class="outreach-empty">Could not load training.</p>';
      ai4iaContainer.innerHTML = '<p class="outreach-empty">Could not load the AI4IA section.</p>';
    }
  }

  document.addEventListener("DOMContentLoaded", loadOutreach);
})();

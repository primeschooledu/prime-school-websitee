document.addEventListener("DOMContentLoaded", function () {

  var coursesGrid = document.getElementById("publicCoursesGrid");
  var filterContainer = document.getElementById("courseFilterButtons");

  var allCourses = [];
  var currentFilter = "all";

  function escapeHtml(value) {
    if (value === null || value === undefined) {
      return "";
    }

    var temporaryElement = document.createElement("div");
    temporaryElement.textContent = String(value);
    return temporaryElement.innerHTML;
  }

  function normalizeCategory(category) {
    var normalized = String(category || "").trim().toLowerCase();
    var allowed = ["academic", "language", "technology", "exams"];

    if (allowed.includes(normalized)) {
      return normalized;
    }

    return "academic";
  }

  function getCategoryLabel(category) {
    var labels = {
      academic: "Academic",
      language: "Language",
      technology: "Technology",
      exams: "Test Preparation"
    };

    return labels[normalizeCategory(category)] || "Academic";
  }

  function getInitials(name) {
    var words = String(name || "").trim().split(/\s+/).filter(Boolean);

    if (words.length === 0) {
      return "PS";
    }

    if (words.length === 1) {
      return words[0].substring(0, 2).toUpperCase();
    }

    return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
  }

  function createCourseCard(course) {
    var name = escapeHtml(course.name_en || "Prime School Course");

    var description = escapeHtml(
      course.description_en ||
      "Contact Prime School for schedules, levels, fees, and registration information."
    );

    var category = normalizeCategory(course.category);
    var categoryLabel = escapeHtml(getCategoryLabel(category));
    var slug = encodeURIComponent(course.slug || "");

    var imageHtml = "";

    if (course.image_url) {
      imageHtml =
        '<img src="' + escapeHtml(course.image_url) + '" alt="' + name + '" class="course-image" loading="lazy">';
    } else {
      imageHtml =
        '<div class="course-image-placeholder">' +
        escapeHtml(getInitials(course.name_en)) +
        "</div>";
    }

    return (
      '<article class="course-card" data-category="' + category + '">' +

      '<div class="course-image-wrapper">' +
      imageHtml +
      '<span class="course-category">' + categoryLabel + "</span>" +
      "</div>" +

      '<div class="course-card-content">' +
      "<h3>" + name + "</h3>" +
      "<p>" + description + "</p>" +
      '<a href="contact.html?course=' + slug + '">' +
      "Enquire about " + name + " \u2192" +
      "</a>" +
      "</div>" +

      "</article>"
    );
  }

  function renderCourses() {
    if (!coursesGrid) {
      return;
    }

    var filteredCourses = currentFilter === "all"
      ? allCourses
      : allCourses.filter(function (course) {
          return normalizeCategory(course.category) === currentFilter;
        });

    if (filteredCourses.length === 0) {
      coursesGrid.innerHTML =
        '<div class="courses-status">No active courses are available in this category.</div>';
      return;
    }

    var html = "";

    filteredCourses.forEach(function (course) {
      html += createCourseCard(course);
    });

    coursesGrid.innerHTML = html;
  }

  async function loadCourses() {
    if (!coursesGrid) {
      return;
    }

    try {
      if (!window.supabaseClient || !window.supabaseClient.from) {
        throw new Error("Supabase client is not available.");
      }

      var result = await window.supabaseClient
        .from("courses")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (result.error) {
        throw result.error;
      }

      allCourses = result.data || [];
      renderCourses();

    } catch (error) {
      console.error("Courses loading failed:", error);

      coursesGrid.innerHTML =
        '<div class="courses-status error">Course information could not be loaded. ' +
        escapeHtml(error.message || "Unknown error") +
        "</div>";
    }
  }

  if (filterContainer) {
    filterContainer.addEventListener("click", function (event) {
      var button = event.target.closest(".course-filter-button");

      if (!button) {
        return;
      }

      currentFilter = button.getAttribute("data-filter") || "all";

      var buttons = filterContainer.querySelectorAll(".course-filter-button");

      buttons.forEach(function (item) {
        item.classList.remove("active");
      });

      button.classList.add("active");
      renderCourses();
    });
  }

  loadCourses();

});
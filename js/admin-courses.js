const loadingOverlay = document.getElementById("adminLoadingOverlay");
const sidebar = document.getElementById("adminSidebar");
const mobileMenuButton = document.getElementById("adminMobileMenuButton");
const logoutButton = document.getElementById("adminLogoutButton");
const sidebarAdminName = document.getElementById("sidebarAdminName");
const sidebarAdminEmail = document.getElementById("sidebarAdminEmail");

const courseAdminForm = document.getElementById("courseAdminForm");
const courseFormTitle = document.getElementById("courseFormTitle");
const courseSaveButton = document.getElementById("courseSaveButton");
const courseCancelButton = document.getElementById("courseCancelButton");

const courseIdInput = document.getElementById("courseId");
const existingCourseImageUrlInput = document.getElementById("existingCourseImageUrl");
const courseSlugInput = document.getElementById("courseSlug");
const courseNameEnInput = document.getElementById("courseNameEn");
const courseNameUzInput = document.getElementById("courseNameUz");
const courseNameRuInput = document.getElementById("courseNameRu");
const courseDescriptionEnInput = document.getElementById("courseDescriptionEn");
const courseDescriptionUzInput = document.getElementById("courseDescriptionUz");
const courseDescriptionRuInput = document.getElementById("courseDescriptionRu");
const courseCategoryInput = document.getElementById("courseCategory");
const courseSortOrderInput = document.getElementById("courseSortOrder");
const courseImageInput = document.getElementById("courseImage");
const courseImagePreview = document.getElementById("courseImagePreview");
const courseIsActiveInput = document.getElementById("courseIsActive");

const coursesSearchInput = document.getElementById("coursesSearchInput");
const coursesResultCount = document.getElementById("coursesResultCount");
const coursesList = document.getElementById("coursesList");
const coursesMessage = document.getElementById("coursesMessage");
const refreshCoursesButton = document.getElementById("refreshCoursesButton");

let allCourses = [];
let temporaryPreviewUrl = null;

function hideLoadingOverlay() {
  if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }
}

function escapeHtml(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showCoursesMessage(message, type) {
  if (!coursesMessage) {
    return;
  }
  coursesMessage.textContent = message;
  coursesMessage.className = "courses-message " + (type || "error");
}

function clearCoursesMessage() {
  if (!coursesMessage) {
    return;
  }
  coursesMessage.textContent = "";
  coursesMessage.className = "courses-message";
}

function normalizeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getFileExtension(fileName) {
  const parts = String(fileName || "").split(".");
  if (parts.length < 2) {
    return "jpg";
  }
  return parts.pop().toLowerCase();
}

function createSafeImageFileName(file) {
  const extension = getFileExtension(file.name);
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timestamp = Date.now();
  return "course-" + timestamp + "-" + randomPart + "." + extension;
}

function getStoragePathFromPublicUrl(publicUrl) {
  if (!publicUrl) {
    return null;
  }
  const marker = "/storage/v1/object/public/course-images/";
  const markerIndex = publicUrl.indexOf(marker);
  if (markerIndex === -1) {
    return null;
  }
  return decodeURIComponent(publicUrl.substring(markerIndex + marker.length));
}

function clearTemporaryPreviewUrl() {
  if (temporaryPreviewUrl) {
    URL.revokeObjectURL(temporaryPreviewUrl);
    temporaryPreviewUrl = null;
  }
}

function displayImagePreview(imageUrl) {
  if (!courseImagePreview) {
    return;
  }
  if (!imageUrl) {
    courseImagePreview.innerHTML = "No image selected";
    return;
  }
  courseImagePreview.innerHTML =
    '<img src="' + escapeHtml(imageUrl) + '" alt="Course image preview">';
}

async function getAuthorizedAdmin() {
  const sessionResult = await window.supabaseClient.auth.getSession();
  if (sessionResult.error) {
    throw sessionResult.error;
  }
  const session = sessionResult.data.session;
  if (!session || !session.user) {
    window.location.replace("index.html");
    return null;
  }
  const profileResult = await window.supabaseClient
    .from("admin_profiles")
    .select("user_id, full_name, role")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (profileResult.error) {
    throw profileResult.error;
  }
  if (!profileResult.data) {
    await window.supabaseClient.auth.signOut();
    window.location.replace("index.html");
    return null;
  }
  return {
    user: session.user,
    profile: profileResult.data
  };
}

function displayAdminInformation(admin) {
  let adminName = "Administrator";
  if (admin.profile.full_name && admin.profile.full_name.trim() !== "") {
    adminName = admin.profile.full_name.trim();
  }
  if (sidebarAdminName) {
    sidebarAdminName.textContent = adminName;
  }
  if (sidebarAdminEmail) {
    sidebarAdminEmail.textContent = admin.user.email || "Authorized administrator";
  }
}

async function uploadCourseImage(file) {
  if (!file) {
    return null;
  }
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG, and WEBP images are allowed.");
  }
  const maximumSize = 5 * 1024 * 1024;
  if (file.size > maximumSize) {
    throw new Error("The image must be smaller than 5 MB.");
  }
  const fileName = createSafeImageFileName(file);
  const uploadResult = await window.supabaseClient.storage
    .from("course-images")
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadResult.error) {
    throw uploadResult.error;
  }
  const publicUrlResult = window.supabaseClient.storage
    .from("course-images")
    .getPublicUrl(fileName);

  if (!publicUrlResult.data || !publicUrlResult.data.publicUrl) {
    throw new Error("The uploaded image URL could not be generated.");
  }
  return {
    publicUrl: publicUrlResult.data.publicUrl,
    storagePath: fileName
  };
}

async function deleteCourseImageByUrl(imageUrl) {
  const storagePath = getStoragePathFromPublicUrl(imageUrl);
  if (!storagePath) {
    return;
  }
  const deleteResult = await window.supabaseClient.storage
    .from("course-images")
    .remove([storagePath]);

  if (deleteResult.error) {
    console.error("Old course image could not be deleted:", deleteResult.error);
  }
}

async function loadCourses() {
  clearCoursesMessage();
  const result = await window.supabaseClient
    .from("courses")
    .select("id, slug, name_en, name_uz, name_ru, description_en, description_uz, description_ru, category, image_url, is_active, sort_order, created_at, updated_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (result.error) {
    throw result.error;
  }
  allCourses = result.data || [];
  applyCourseFilters();
}

function applyCourseFilters() {
  const searchValue = coursesSearchInput ? coursesSearchInput.value.trim().toLowerCase() : "";
  const filteredCourses = allCourses.filter(function (course) {
    const searchableText = [
      course.slug,
      course.name_en,
      course.name_uz,
      course.name_ru,
      course.description_en,
      course.description_uz,
      course.description_ru,
      course.category
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(searchValue);
  });
  renderCourses(filteredCourses);
}

function renderCourses(courses) {
  if (!coursesList) {
    return;
  }
  if (coursesResultCount) {
    const label = courses.length === 1 ? "course" : "courses";
    coursesResultCount.textContent = courses.length + " " + label;
  }
  if (!courses || courses.length === 0) {
    coursesList.innerHTML = '<div class="admin-empty-state">No courses found.</div>';
    return;
  }

  let cards = "";
  courses.forEach(function (course) {
    const courseId = escapeHtml(course.id);
    const courseName = escapeHtml(course.name_en || "Untitled course");
    const description = escapeHtml(course.description_en || "No description provided.");
    const category = escapeHtml(course.category || "Uncategorized");
    const sortOrder = escapeHtml(
      course.sort_order !== null && course.sort_order !== undefined ? course.sort_order : 0
    );

    let imageContent = '<div class="course-admin-image-placeholder">No image</div>';
    if (course.image_url) {
      imageContent = '<img src="' + escapeHtml(course.image_url) + '" alt="' + courseName + '">';
    }

    cards +=
      '<article class="course-admin-card" data-course-id="' + courseId + '">' +
        '<div class="course-admin-image">' + imageContent + "</div>" +
        '<div class="course-admin-content">' +
          "<h3>" + courseName + "</h3>" +
          "<p>" + description + "</p>" +
          '<div class="course-admin-meta">' +
            '<span class="course-meta-badge">' + category + "</span>" +
            '<span class="course-meta-badge">Order: ' + sortOrder + "</span>" +
            '<span class="course-meta-badge ' + (course.is_active ? "" : "inactive") + '">' +
            (course.is_active ? "Active" : "Inactive") +
            "</span>" +
          "</div>" +
        "</div>" +
        '<div class="course-card-actions">' +
          '<button type="button" class="course-card-button course-edit-button" data-action="edit">Edit</button>' +
          '<button type="button" class="course-card-button course-delete-button" data-action="delete">Delete</button>' +
        "</div>" +
      "</article>";
  });
  coursesList.innerHTML = cards;
}

function resetCourseForm() {
  if (!courseAdminForm) return;
  courseAdminForm.reset();
  if (courseIdInput) courseIdInput.value = "";
  if (existingCourseImageUrlInput) existingCourseImageUrlInput.value = "";
  if (courseSortOrderInput) courseSortOrderInput.value = "0";
  if (courseIsActiveInput) courseIsActiveInput.checked = true;
  if (courseFormTitle) courseFormTitle.textContent = "Add New Course";
  if (courseSaveButton) courseSaveButton.textContent = "Add Course";
  clearTemporaryPreviewUrl();
  displayImagePreview(null);
}

function populateCourseForm(course) {
  if (!course) return;
  if (courseIdInput) courseIdInput.value = course.id || "";
  if (existingCourseImageUrlInput) existingCourseImageUrlInput.value = course.image_url || "";
  if (courseSlugInput) courseSlugInput.value = course.slug || "";
  if (courseNameEnInput) courseNameEnInput.value = course.name_en || "";
  if (courseNameUzInput) courseNameUzInput.value = course.name_uz || "";
  if (courseNameRuInput) courseNameRuInput.value = course.name_ru || "";
  if (courseDescriptionEnInput) courseDescriptionEnInput.value = course.description_en || "";
  if (courseDescriptionUzInput) courseDescriptionUzInput.value = course.description_uz || "";
  if (courseDescriptionRuInput) courseDescriptionRuInput.value = course.description_ru || "";
  if (courseCategoryInput) courseCategoryInput.value = course.category || "";
  if (courseSortOrderInput) courseSortOrderInput.value = course.sort_order !== null && course.sort_order !== undefined ? course.sort_order : 0;
  if (courseIsActiveInput) courseIsActiveInput.checked = Boolean(course.is_active);
  if (courseImageInput) courseImageInput.value = "";
  if (courseFormTitle) courseFormTitle.textContent = "Edit Course";
  if (courseSaveButton) courseSaveButton.textContent = "Save Changes";
  
  clearTemporaryPreviewUrl();
  displayImagePreview(course.image_url || null);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function validateCourseForm(data) {
  if (!data.slug) return "Please enter the course slug.";
  if (!data.name_en) return "Please enter the English course name.";
  if (!data.name_uz) return "Please enter the Uzbek course name.";
  if (!data.name_ru) return "Please enter the Russian course name.";
  if (!data.category) return "Please select a course category.";
  return null;
}

async function handleCourseSubmit(event) {
  event.preventDefault();
  clearCoursesMessage();

  const formData = new FormData(courseAdminForm);
  const courseId = String(formData.get("course_id") || "").trim();
  const existingImageUrl = String(formData.get("existing_image_url") || "").trim();
  const selectedImage = courseImageInput && courseImageInput.files ? courseImageInput.files[0] : null;
  const sortOrderValue = Number(formData.get("sort_order") || 0);

  const courseData = {
    slug: normalizeSlug(formData.get("slug")),
    name_en: String(formData.get("name_en") || "").trim(),
    name_uz: String(formData.get("name_uz") || "").trim(),
    name_ru: String(formData.get("name_ru") || "").trim(),
    description_en: String(formData.get("description_en") || "").trim() || null,
    description_uz: String(formData.get("description_uz") || "").trim() || null,
    description_ru: String(formData.get("description_ru") || "").trim() || null,
    category: String(formData.get("category") || "").trim(),
    sort_order: Number.isInteger(sortOrderValue) ? sortOrderValue : 0,
    is_active: formData.get("is_active") === "on",
    image_url: existingImageUrl || null
  };

  const validationError = validateCourseForm(courseData);
  if (validationError) {
    showCoursesMessage(validationError, "error");
    return;
  }

  courseSaveButton.disabled = true;
  courseSaveButton.textContent = courseId ? "Saving..." : "Adding...";
  let uploadedImage = null;

  try {
    if (selectedImage) {
      uploadedImage = await uploadCourseImage(selectedImage);
      courseData.image_url = uploadedImage.publicUrl;
    }

    let databaseResult;
    if (courseId) {
      databaseResult = await window.supabaseClient.from("courses").update(courseData).eq("id", courseId);
    } else {
      databaseResult = await window.supabaseClient.from("courses").insert([courseData]);
    }

    if (databaseResult.error) {
      throw databaseResult.error;
    }

    if (selectedImage && existingImageUrl && existingImageUrl !== courseData.image_url) {
      await deleteCourseImageByUrl(existingImageUrl);
    }

    showCoursesMessage(courseId ? "Course updated successfully." : "Course added successfully.", "success");
    resetCourseForm();
    await loadCourses();
  } catch (error) {
    console.error("Course save failed:", error);
    if (uploadedImage) {
      await window.supabaseClient.storage.from("course-images").remove([uploadedImage.storagePath]);
    }
    let errorMessage = "The course could not be saved.";
    if (error && error.message && error.message.toLowerCase().includes("duplicate")) {
      errorMessage = "A course with this slug already exists.";
    } else if (error && error.message) {
      errorMessage = errorMessage + " " + error.message;
    }
    showCoursesMessage(errorMessage, "error");
  } finally {
    courseSaveButton.disabled = false;
    courseSaveButton.textContent = courseId ? "Save Changes" : "Add Course";
  }
}

async function deleteCourse(course) {
  const confirmed = window.confirm('Are you sure you want to delete "' + (course.name_en || "this course") + '"?');
  if (!confirmed) return;

  try {
    const result = await window.supabaseClient.from("courses").delete().eq("id", course.id);
    if (result.error) throw result.error;

    if (course.image_url) {
      await deleteCourseImageByUrl(course.image_url);
    }

    allCourses = allCourses.filter(function (item) {
      return item.id !== course.id;
    });

    applyCourseFilters();
    showCoursesMessage("Course deleted successfully.", "success");

    if (courseIdInput && courseIdInput.value === course.id) {
      resetCourseForm();
    }
  } catch (error) {
    console.error("Course deletion failed:", error);
    showCoursesMessage("The course could not be deleted.", "error");
  }
}

function handleCoursesListClick(event) {
  const clickedButton = event.target.closest(".course-card-button");
  if (!clickedButton) return;

  const courseCard = clickedButton.closest(".course-admin-card[data-course-id]");
  if (!courseCard) return;

  const courseId = courseCard.getAttribute("data-course-id");
  const course = allCourses.find(function (item) {
    return item.id === courseId;
  });

  if (!course) return;
  const action = clickedButton.getAttribute("data-action");

  if (action === "edit") populateCourseForm(course);
  if (action === "delete") deleteCourse(course);
}

function handleCourseImageChange() {
  clearTemporaryPreviewUrl();
  const selectedFile = courseImageInput && courseImageInput.files ? courseImageInput.files[0] : null;

  if (!selectedFile) {
    displayImagePreview(existingCourseImageUrlInput ? existingCourseImageUrlInput.value : null);
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(selectedFile.type)) {
    courseImageInput.value = "";
    showCoursesMessage("Only JPG, PNG, and WEBP images are allowed.", "error");
    return;
  }

  temporaryPreviewUrl = URL.createObjectURL(selectedFile);
  displayImagePreview(temporaryPreviewUrl);
}

async function handleRefreshCourses() {
  if (!refreshCoursesButton) return;
  refreshCoursesButton.disabled = true;
  refreshCoursesButton.textContent = "Refreshing...";

  try {
    await loadCourses();
    showCoursesMessage("Courses refreshed.", "success");
  } catch (error) {
    console.error("Course refresh failed:", error);
    showCoursesMessage("Courses could not be refreshed.", "error");
  } finally {
    refreshCoursesButton.disabled = false;
    refreshCoursesButton.textContent = "Refresh";
  }
}

async function handleLogout() {
  if (!logoutButton) return;
  logoutButton.disabled = true;
  logoutButton.textContent = "Signing out...";

  try {
    const result = await window.supabaseClient.auth.signOut();
    if (result.error) throw result.error;
    window.location.replace("index.html");
  } catch (error) {
    console.error("Sign out failed:", error);
    logoutButton.disabled = false;
    logoutButton.textContent = "Sign Out";
  }
}

function toggleMobileSidebar() {
  if (!sidebar || !mobileMenuButton) return;
  const isOpen = sidebar.classList.toggle("open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
}

function closeMobileSidebarOnResize() {
  if (window.innerWidth > 820 && sidebar && mobileMenuButton) {
    sidebar.classList.remove("open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
}

async function initializeCoursesPage() {
  try {
    const admin = await getAuthorizedAdmin();
    if (!admin) return;
    displayAdminInformation(admin);
    resetCourseForm();
    await loadCourses();
  } catch (error) {
    console.error("Courses page initialization failed:", error);
    showCoursesMessage("Course management could not be loaded. Check the database permissions.", "error");
  } finally {
    hideLoadingOverlay();
  }
}

if (courseAdminForm) courseAdminForm.addEventListener("submit", handleCourseSubmit);
if (courseCancelButton) courseCancelButton.addEventListener("click", resetCourseForm);
if (courseImageInput) courseImageInput.addEventListener("change", handleCourseImageChange);
if (courseSlugInput) courseSlugInput.addEventListener("blur", function () {
  courseSlugInput.value = normalizeSlug(courseSlugInput.value);
});
if (coursesSearchInput) coursesSearchInput.addEventListener("input", applyCourseFilters);
if (coursesList) coursesList.addEventListener("click", handleCoursesListClick);
if (refreshCoursesButton) refreshCoursesButton.addEventListener("click", handleRefreshCourses);
if (logoutButton) logoutButton.addEventListener("click", handleLogout);
if (mobileMenuButton) mobileMenuButton.addEventListener("click", toggleMobileSidebar);

window.addEventListener("resize", closeMobileSidebarOnResize);
window.addEventListener("beforeunload", clearTemporaryPreviewUrl);
window.supabaseClient.auth.onAuthStateChange(function (event, session) {
  if (event === "SIGNED_OUT" || !session) {
    window.location.replace("index.html");
  }
});

initializeCoursesPage();
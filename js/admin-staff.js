var loadingOverlay = document.getElementById("adminLoadingOverlay");
var sidebar = document.getElementById("adminSidebar");
var mobileMenuButton = document.getElementById("adminMobileMenuButton");
var logoutButton = document.getElementById("adminLogoutButton");
var sidebarAdminName = document.getElementById("sidebarAdminName");
var sidebarAdminEmail = document.getElementById("sidebarAdminEmail");

var staffAdminForm = document.getElementById("staffAdminForm");
var staffFormTitle = document.getElementById("staffFormTitle");
var staffSaveButton = document.getElementById("staffSaveButton");
var staffCancelButton = document.getElementById("staffCancelButton");

var staffIdInput = document.getElementById("staffId");
var existingStaffImageUrlInput = document.getElementById("existingStaffImageUrl");

var staffFullNameInput = document.getElementById("staffFullName");
var staffPositionEnInput = document.getElementById("staffPositionEn");
var staffPositionUzInput = document.getElementById("staffPositionUz");
var staffPositionRuInput = document.getElementById("staffPositionRu");
var staffSubjectsInput = document.getElementById("staffSubjects");
var staffBioEnInput = document.getElementById("staffBioEn");
var staffBioUzInput = document.getElementById("staffBioUz");
var staffBioRuInput = document.getElementById("staffBioRu");
var staffEmailInput = document.getElementById("staffEmail");
var staffPhoneInput = document.getElementById("staffPhone");
var staffSortOrderInput = document.getElementById("staffSortOrder");
var staffTypeInput = document.getElementById("staffType");
var staffImageInput = document.getElementById("staffImage");
var staffImagePreview = document.getElementById("staffImagePreview");
var staffIsActiveInput = document.getElementById("staffIsActive");

var staffSearchInput = document.getElementById("staffSearchInput");
var staffResultCount = document.getElementById("staffResultCount");
var staffList = document.getElementById("staffList");
var staffMessage = document.getElementById("staffMessage");
var refreshStaffButton = document.getElementById("refreshStaffButton");

var allStaff = [];
var temporaryPreviewUrl = null;

function hideLoadingOverlay() {
  if (loadingOverlay) {
    loadingOverlay.classList.add("hidden");
  }
}

function escapeHtml(value) {
  if (value === null || value === undefined) {
    return "";
  }

  var htmlEntities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  return String(value).replace(/[&<>"']/g, function (character) {
    return htmlEntities[character];
  });
}

function showStaffMessage(message, type) {
  if (!staffMessage) {
    return;
  }

  staffMessage.textContent = message;
  staffMessage.className = "staff-message " + (type || "error");
}

function clearStaffMessage() {
  if (!staffMessage) {
    return;
  }

  staffMessage.textContent = "";
  staffMessage.className = "staff-message";
}

function getFileExtension(fileName) {
  var parts = String(fileName || "").split(".");

  if (parts.length < 2) {
    return "jpg";
  }

  return parts.pop().toLowerCase();
}

function createSafeStaffImageFileName(file) {
  var extension = getFileExtension(file.name);
  var randomPart = Math.random().toString(36).slice(2, 10);
  return "staff-" + Date.now() + "-" + randomPart + "." + extension;
}

function getStoragePathFromPublicUrl(publicUrl) {
  if (!publicUrl) {
    return null;
  }

  var marker = "/storage/v1/object/public/staff-images/";
  var markerIndex = publicUrl.indexOf(marker);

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

function displayStaffImagePreview(imageUrl) {
  if (!staffImagePreview) {
    return;
  }

  if (!imageUrl) {
    staffImagePreview.textContent = "No image selected";
    return;
  }

  staffImagePreview.innerHTML = '<img src="' + escapeHtml(imageUrl) + '" alt="Staff image preview">';
}

async function getAuthorizedAdmin() {
  var sessionResult = await window.supabaseClient.auth.getSession();

  if (sessionResult.error) {
    throw sessionResult.error;
  }

  var session = sessionResult.data.session;

  if (!session || !session.user) {
    window.location.replace("index.html");
    return null;
  }

  var profileResult = await window.supabaseClient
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
  var adminName = "Administrator";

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

async function uploadStaffImage(file) {
  if (!file) {
    return null;
  }

  var allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG, and WEBP images are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("The image must be smaller than 5 MB.");
  }

  var fileName = createSafeStaffImageFileName(file);

  var uploadResult = await window.supabaseClient.storage
    .from("staff-images")
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadResult.error) {
    throw uploadResult.error;
  }

  var publicUrlResult = window.supabaseClient.storage
    .from("staff-images")
    .getPublicUrl(fileName);

  if (!publicUrlResult.data || !publicUrlResult.data.publicUrl) {
    throw new Error("The uploaded image URL could not be generated.");
  }

  return {
    publicUrl: publicUrlResult.data.publicUrl,
    storagePath: fileName
  };
}

async function deleteStaffImageByUrl(imageUrl) {
  var storagePath = getStoragePathFromPublicUrl(imageUrl);

  if (!storagePath) {
    return;
  }

  var deleteResult = await window.supabaseClient.storage
    .from("staff-images")
    .remove([storagePath]);

  if (deleteResult.error) {
    console.error("Staff image deletion failed:", deleteResult.error);
  }
}

async function loadStaff() {
  clearStaffMessage();

  var result = await window.supabaseClient
    .from("staff")
    .select(
      "id, full_name, position_en, position_uz, position_ru, subjects, bio_en, bio_uz, bio_ru, email, phone, staff_type, image_url, is_active, sort_order, created_at, updated_at"
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (result.error) {
    throw result.error;
  }

  allStaff = result.data || [];
  applyStaffFilters();
}

function applyStaffFilters() {
  var searchValue = staffSearchInput
    ? staffSearchInput.value.trim().toLowerCase()
    : "";

  var filteredStaff = allStaff.filter(function (member) {
    var searchableText = [
      member.full_name,
      member.position_en,
      member.position_uz,
      member.position_ru,
      member.subjects,
      member.bio_en,
      member.bio_uz,
      member.bio_ru,
      member.email,
      member.phone,
      member.staff_type
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(searchValue);
  });

  renderStaff(filteredStaff);
}

function renderStaff(staffMembers) {
  if (!staffList) {
    return;
  }

  if (staffResultCount) {
    var label = staffMembers.length === 1 ? "staff member" : "staff members";
    staffResultCount.textContent = staffMembers.length + " " + label;
  }

  if (!staffMembers || staffMembers.length === 0) {
    staffList.innerHTML = '<div class="admin-empty-state">No staff members found.</div>';
    return;
  }

  var cards = "";

  staffMembers.forEach(function (member) {
    var memberId = escapeHtml(member.id);
    var memberName = escapeHtml(member.full_name || "Unnamed staff member");
    var position = escapeHtml(member.position_en || "Position not provided");
    var biography = escapeHtml(member.bio_en || "No biography provided.");
    var subjects = escapeHtml(member.subjects || "No subjects listed");
    var staffType = escapeHtml(member.staff_type || "teacher");
    var sortOrder = escapeHtml(
      member.sort_order !== null && member.sort_order !== undefined
        ? member.sort_order
        : 0
    );

    var imageContent =
      '<div class="staff-admin-image-placeholder">No image</div>';

    if (member.image_url) {
      imageContent =
        '<img src="' + escapeHtml(member.image_url) + '" alt="' + memberName + '">';
    }

    cards +=
      '<article class="staff-admin-card" data-staff-id="' + memberId + '">' +
      '<div class="staff-admin-image">' + imageContent + "</div>" +
      '<div class="staff-admin-content">' +
      "<h3>" + memberName + "</h3>" +
      '<span class="staff-admin-position">' + position + "</span>" +
      "<p>" + biography + "</p>" +
      '<div class="staff-admin-meta">' +
      '<span class="staff-meta-badge">' + subjects + "</span>" +
      '<span class="staff-meta-badge">' + staffType + "</span>" +
      '<span class="staff-meta-badge">Order: ' + sortOrder + "</span>" +
      '<span class="staff-meta-badge ' + (member.is_active ? "" : "inactive") + '">' +
      (member.is_active ? "Active" : "Inactive") +
      "</span>" +
      "</div>" +
      "</div>" +
      '<div class="staff-card-actions">' +
      '<button type="button" class="staff-card-button staff-edit-button" data-action="edit">Edit</button>' +
      '<button type="button" class="staff-card-button staff-delete-button" data-action="delete">Delete</button>' +
      "</div>" +
      "</article>";
  });

  staffList.innerHTML = cards;
}

function resetStaffForm() {
  if (!staffAdminForm) {
    return;
  }

  staffAdminForm.reset();

  if (staffIdInput) {
    staffIdInput.value = "";
  }

  if (existingStaffImageUrlInput) {
    existingStaffImageUrlInput.value = "";
  }

  if (staffSortOrderInput) {
    staffSortOrderInput.value = "0";
  }

  if (staffTypeInput) {
    staffTypeInput.value = "teacher";
  }

  if (staffIsActiveInput) {
    staffIsActiveInput.checked = true;
  }

  if (staffFormTitle) {
    staffFormTitle.textContent = "Add Staff Member";
  }

  if (staffSaveButton) {
    staffSaveButton.textContent = "Add Staff Member";
  }

  if (staffImageInput) {
    staffImageInput.value = "";
  }

  clearTemporaryPreviewUrl();
  displayStaffImagePreview(null);
}

function populateStaffForm(member) {
  if (!member) {
    return;
  }

  if (staffIdInput) {
    staffIdInput.value = member.id || "";
  }

  if (existingStaffImageUrlInput) {
    existingStaffImageUrlInput.value = member.image_url || "";
  }

  if (staffFullNameInput) {
    staffFullNameInput.value = member.full_name || "";
  }

  if (staffPositionEnInput) {
    staffPositionEnInput.value = member.position_en || "";
  }

  if (staffPositionUzInput) {
    staffPositionUzInput.value = member.position_uz || "";
  }

  if (staffPositionRuInput) {
    staffPositionRuInput.value = member.position_ru || "";
  }

  if (staffSubjectsInput) {
    staffSubjectsInput.value = member.subjects || "";
  }

  if (staffBioEnInput) {
    staffBioEnInput.value = member.bio_en || "";
  }

  if (staffBioUzInput) {
    staffBioUzInput.value = member.bio_uz || "";
  }

  if (staffBioRuInput) {
    staffBioRuInput.value = member.bio_ru || "";
  }

  if (staffEmailInput) {
    staffEmailInput.value = member.email || "";
  }

  if (staffPhoneInput) {
    staffPhoneInput.value = member.phone || "";
  }

  if (staffSortOrderInput) {
    staffSortOrderInput.value =
      member.sort_order !== null && member.sort_order !== undefined
        ? member.sort_order
        : 0;
  }

  if (staffTypeInput) {
    staffTypeInput.value = member.staff_type || "teacher";
  }

  if (staffIsActiveInput) {
    staffIsActiveInput.checked = Boolean(member.is_active);
  }

  if (staffImageInput) {
    staffImageInput.value = "";
  }

  if (staffFormTitle) {
    staffFormTitle.textContent = "Edit Staff Member";
  }

  if (staffSaveButton) {
    staffSaveButton.textContent = "Save Changes";
  }

  clearTemporaryPreviewUrl();
  displayStaffImagePreview(member.image_url || null);

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function validateStaffData(staffData) {
  if (!staffData.full_name) {
    return "Please enter the staff member's full name.";
  }

  if (!staffData.position_en) {
    return "Please enter the English position.";
  }

  if (!staffData.position_uz) {
    return "Please enter the Uzbek position.";
  }

  if (!staffData.position_ru) {
    return "Please enter the Russian position.";
  }

  return null;
}

async function handleStaffSubmit(event) {
  event.preventDefault();
  clearStaffMessage();

  if (!staffAdminForm) {
    return;
  }

  var formData = new FormData(staffAdminForm);

  var staffId = String(formData.get("staff_id") || "").trim();
  var existingImageUrl = String(formData.get("existing_image_url") || "").trim();

  var selectedImage =
    staffImageInput && staffImageInput.files ? staffImageInput.files[0] : null;

  var parsedSortOrder = Number(formData.get("sort_order") || 0);

  var staffData = {
    full_name: String(formData.get("full_name") || "").trim(),
    position_en: String(formData.get("position_en") || "").trim(),
    position_uz: String(formData.get("position_uz") || "").trim(),
    position_ru: String(formData.get("position_ru") || "").trim(),
    subjects: String(formData.get("subjects") || "").trim() || null,
    bio_en: String(formData.get("bio_en") || "").trim() || null,
    bio_uz: String(formData.get("bio_uz") || "").trim() || null,
    bio_ru: String(formData.get("bio_ru") || "").trim() || null,
    email: String(formData.get("email") || "").trim() || null,
    phone: String(formData.get("phone") || "").trim() || null,
    staff_type: String(formData.get("staff_type") || "teacher").trim(),
    sort_order: Number.isFinite(parsedSortOrder) ? Math.trunc(parsedSortOrder) : 0,
    is_active: formData.get("is_active") === "on",
    image_url: existingImageUrl || null
  };

  var validationError = validateStaffData(staffData);

  if (validationError) {
    showStaffMessage(validationError, "error");
    return;
  }

  if (staffSaveButton) {
    staffSaveButton.disabled = true;
    staffSaveButton.textContent = staffId ? "Saving..." : "Adding...";
  }

  var uploadedImage = null;

  try {
    if (selectedImage) {
      uploadedImage = await uploadStaffImage(selectedImage);
      staffData.image_url = uploadedImage.publicUrl;
    }

    var databaseResult;

    if (staffId) {
      databaseResult = await window.supabaseClient
        .from("staff")
        .update(staffData)
        .eq("id", staffId);
    } else {
      databaseResult = await window.supabaseClient
        .from("staff")
        .insert([staffData]);
    }

    if (databaseResult.error) {
      throw databaseResult.error;
    }

    if (
      selectedImage &&
      existingImageUrl &&
      existingImageUrl !== staffData.image_url
    ) {
      await deleteStaffImageByUrl(existingImageUrl);
    }

    showStaffMessage(
      staffId
        ? "Staff member updated successfully."
        : "Staff member added successfully.",
      "success"
    );

    resetStaffForm();
    await loadStaff();
  } catch (error) {
    console.error("Staff save failed:", error);

    if (uploadedImage) {
      var cleanupResult = await window.supabaseClient.storage
        .from("staff-images")
        .remove([uploadedImage.storagePath]);

      if (cleanupResult.error) {
        console.error("Uploaded image cleanup failed:", cleanupResult.error);
      }
    }

    showStaffMessage(
      "The staff member could not be saved. " +
        (error && error.message ? error.message : ""),
      "error"
    );
  } finally {
    if (staffSaveButton) {
      staffSaveButton.disabled = false;
      staffSaveButton.textContent = staffId ? "Save Changes" : "Add Staff Member";
    }
  }
}

async function deleteStaffMember(member) {
  var confirmed = window.confirm(
    'Are you sure you want to delete "' +
      (member.full_name || "this staff member") +
      '"?'
  );

  if (!confirmed) {
    return;
  }

  try {
    var result = await window.supabaseClient
      .from("staff")
      .delete()
      .eq("id", member.id);

    if (result.error) {
      throw result.error;
    }

    if (member.image_url) {
      await deleteStaffImageByUrl(member.image_url);
    }

    allStaff = allStaff.filter(function (item) {
      return item.id !== member.id;
    });

    applyStaffFilters();

    showStaffMessage("Staff member deleted successfully.", "success");

    if (staffIdInput && staffIdInput.value === member.id) {
      resetStaffForm();
    }
  } catch (error) {
    console.error("Staff deletion failed:", error);
    showStaffMessage("The staff member could not be deleted.", "error");
  }
}

function handleStaffListClick(event) {
  var clickedButton = event.target.closest(".staff-card-button");

  if (!clickedButton) {
    return;
  }

  var staffCard = clickedButton.closest(".staff-admin-card[data-staff-id]");

  if (!staffCard) {
    return;
  }

  var memberId = staffCard.getAttribute("data-staff-id");

  var member = allStaff.find(function (item) {
    return item.id === memberId;
  });

  if (!member) {
    return;
  }

  var action = clickedButton.getAttribute("data-action");

  if (action === "edit") {
    populateStaffForm(member);
  }

  if (action === "delete") {
    deleteStaffMember(member);
  }
}

function handleStaffImageChange() {
  clearTemporaryPreviewUrl();

  var selectedFile =
    staffImageInput && staffImageInput.files ? staffImageInput.files[0] : null;

  if (!selectedFile) {
    displayStaffImagePreview(
      existingStaffImageUrlInput ? existingStaffImageUrlInput.value : null
    );
    return;
  }

  var allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(selectedFile.type)) {
    staffImageInput.value = "";
    showStaffMessage("Only JPG, PNG, and WEBP images are allowed.", "error");
    return;
  }

  if (selectedFile.size > 5 * 1024 * 1024) {
    staffImageInput.value = "";
    showStaffMessage("The image must be smaller than 5 MB.", "error");
    return;
  }

  temporaryPreviewUrl = URL.createObjectURL(selectedFile);
  displayStaffImagePreview(temporaryPreviewUrl);
}

async function handleRefreshStaff() {
  if (!refreshStaffButton) {
    return;
  }

  refreshStaffButton.disabled = true;
  refreshStaffButton.textContent = "Refreshing...";

  try {
    await loadStaff();
    showStaffMessage("Staff members refreshed.", "success");
  } catch (error) {
    console.error("Staff refresh failed:", error);
    showStaffMessage("Staff members could not be refreshed.", "error");
  } finally {
    refreshStaffButton.disabled = false;
    refreshStaffButton.textContent = "Refresh";
  }
}

async function handleLogout() {
  if (!logoutButton) {
    return;
  }

  logoutButton.disabled = true;
  logoutButton.textContent = "Signing out...";

  try {
    var result = await window.supabaseClient.auth.signOut();

    if (result.error) {
      throw result.error;
    }

    window.location.replace("index.html");
  } catch (error) {
    console.error("Sign out failed:", error);
    logoutButton.disabled = false;
    logoutButton.textContent = "Sign Out";
  }
}

function toggleMobileSidebar() {
  if (!sidebar || !mobileMenuButton) {
    return;
  }

  var isOpen = sidebar.classList.toggle("open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
}

function closeMobileSidebarOnResize() {
  if (window.innerWidth > 820 && sidebar && mobileMenuButton) {
    sidebar.classList.remove("open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
}

async function initializeStaffPage() {
  try {
    if (!window.supabaseClient) {
      throw new Error("Supabase client is not available.");
    }

    var admin = await getAuthorizedAdmin();

    if (!admin) {
      return;
    }

    displayAdminInformation(admin);
    resetStaffForm();
    await loadStaff();
  } catch (error) {
    console.error("Staff page initialization failed:", error);
    showStaffMessage(
      "Staff management could not be loaded. " +
        (error && error.message ? error.message : ""),
      "error"
    );
  } finally {
    hideLoadingOverlay();
  }
}

if (staffAdminForm) {
  staffAdminForm.addEventListener("submit", handleStaffSubmit);
}

if (staffCancelButton) {
  staffCancelButton.addEventListener("click", resetStaffForm);
}

if (staffImageInput) {
  staffImageInput.addEventListener("change", handleStaffImageChange);
}

if (staffSearchInput) {
  staffSearchInput.addEventListener("input", applyStaffFilters);
}

if (staffList) {
  staffList.addEventListener("click", handleStaffListClick);
}

if (refreshStaffButton) {
  refreshStaffButton.addEventListener("click", handleRefreshStaff);
}

if (logoutButton) {
  logoutButton.addEventListener("click", handleLogout);
}

if (mobileMenuButton) {
  mobileMenuButton.addEventListener("click", toggleMobileSidebar);
}

window.addEventListener("resize", closeMobileSidebarOnResize);
window.addEventListener("beforeunload", clearTemporaryPreviewUrl);

if (window.supabaseClient && window.supabaseClient.auth) {
  window.supabaseClient.auth.onAuthStateChange(function (event, session) {
    if (event === "SIGNED_OUT" || !session) {
      window.location.replace("index.html");
    }
  });
}

initializeStaffPage();
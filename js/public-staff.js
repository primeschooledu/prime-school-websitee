var publicStaffGrid = document.getElementById("publicStaffGrid");

function escapePublicStaffHtml(value) {
  if (value === null || value === undefined) {
    return "";
  }

  var entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  return String(value).replace(/[&<>"']/g, function (character) {
    return entities[character];
  });
}

function createStaffInitials(fullName) {
  var words = String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "PS";
  }

  if (words.length === 1) {
    return words[0].substring(0, 2).toUpperCase();
  }

  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

function normalizeTelephone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

function renderSubjects(subjects) {
  if (!subjects) {
    return "";
  }

  var subjectList = String(subjects)
    .split(",")
    .map(function (subject) {
      return subject.trim();
    })
    .filter(Boolean);

  if (subjectList.length === 0) {
    return "";
  }

  var badges = "";

  subjectList.forEach(function (subject) {
    badges +=
      '<span class="staff-subject-badge">' +
      escapePublicStaffHtml(subject) +
      "</span>";
  });

  return '<div class="staff-subjects">' + badges + "</div>";
}

function renderContactInformation(member) {
  var contactItems = "";

  if (member.email) {
    var safeEmail = escapePublicStaffHtml(member.email);

    contactItems +=
      '<div class="staff-contact-item">' +
      "<span>Email</span>" +
      '<a href="mailto:' + safeEmail + '">' +
      safeEmail +
      "</a>" +
      "</div>";
  }

  if (member.phone) {
    var safePhone = escapePublicStaffHtml(member.phone);
    var telephoneLink = escapePublicStaffHtml(normalizeTelephone(member.phone));

    contactItems +=
      '<div class="staff-contact-item">' +
      "<span>Telephone</span>" +
      '<a href="tel:' + telephoneLink + '">' +
      safePhone +
      "</a>" +
      "</div>";
  }

  contactItems +=
    '<div class="staff-contact-item">' +
    "<span>Institution</span>" +
    "<strong>Prime School</strong>" +
    "</div>";

  return '<div class="staff-contact-list">' + contactItems + "</div>";
}

function createStaffCard(member) {
  var fullName = escapePublicStaffHtml(
    member.full_name || "Prime School Staff Member"
  );

  var position = escapePublicStaffHtml(
    member.position_en || member.title_en || "Staff Member"
  );

  var biography = escapePublicStaffHtml(member.bio_en || "");

  var profileVisual = "";

  if (member.image_url) {
    profileVisual =
      '<div class="staff-photo">' +
      '<img src="' + escapePublicStaffHtml(member.image_url) + '" alt="' + fullName + '">' +
      "</div>";
  } else {
    profileVisual =
      '<div class="staff-avatar">' +
      escapePublicStaffHtml(createStaffInitials(member.full_name)) +
      "</div>";
  }

  return (
    '<article class="staff-card">' +
    profileVisual +
    "<h3>" + fullName + "</h3>" +
    '<p class="staff-role">' + position + "</p>" +
    renderSubjects(member.subjects) +
    renderContactInformation(member) +
    (biography
      ? '<p class="staff-card-description">' + biography + "</p>"
      : "") +
    "</article>"
  );
}

function createGeneralAdministrationCard() {
  return (
    '<article class="staff-card">' +

    '<div class="staff-avatar">' +
    "PS" +
    "</div>" +

    "<h3>Prime School Administration</h3>" +

    '<p class="staff-role">General Institutional Contact</p>' +

    '<div class="staff-contact-list">' +

    '<div class="staff-contact-item">' +
    "<span>Email</span>" +
    '<a href="mailto:info@primeschooledu.uz">info@primeschooledu.uz</a>' +
    "</div>" +

    '<div class="staff-contact-item">' +
    "<span>Telephone</span>" +
    '<a href="tel:+998959586887">+998 95 958 68 87</a>' +
    "</div>" +

    '<div class="staff-contact-item">' +
    "<span>Instagram</span>" +
    '<a href="https://www.instagram.com/primeschool_/" target="_blank" rel="noopener noreferrer">@primeschool_</a>' +
    "</div>" +

    "</div>" +

    '<p class="staff-card-description">' +
    "Handles general enquiries, institutional verification, course information, registration, and communication with students and families." +
    "</p>" +

    "</article>"
  );
}

async function loadPublicStaff() {
  if (!publicStaffGrid) {
    return;
  }

  if (!window.supabaseClient || !window.supabaseClient.from) {
    publicStaffGrid.innerHTML =
      '<div class="staff-directory-message error">Staff information could not be loaded.</div>';
    return;
  }

  try {
    var result = await window.supabaseClient
      .from("staff")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (result.error) {
      throw result.error;
    }

    var staffMembers = result.data || [];
    var cards = "";

    staffMembers.forEach(function (member) {
      cards += createStaffCard(member);
    });

    cards += createGeneralAdministrationCard();

    publicStaffGrid.innerHTML = cards;
  } catch (error) {
    console.error("Public staff loading failed:", error);

    publicStaffGrid.innerHTML =
      '<div class="staff-directory-message error">Staff information is temporarily unavailable. Please contact Prime School administration.</div>';
  }
}

loadPublicStaff();

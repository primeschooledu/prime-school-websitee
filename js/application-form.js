const applicationForm = document.getElementById("courseApplicationForm");
const applicationMessage = document.getElementById("courseApplicationMessage");
const applicationSubmitButton = document.getElementById(
  "courseApplicationSubmitButton"
);

// O'zgaruvchilar nomi o'zgartirildi, sahifadagi boshqa fayllar bilan to'qnashmasligi uchun
const FORM_SUPABASE_URL = "https://zqmtvbzpozhkahkgdjbh.supabase.co";
const FORM_SUPABASE_KEY =
  "sb_publishable_RL7e0CrWC7wmKU5OYPvd9Q_K8VJtkyQ";

function showApplicationMessage(message, type) {
  if (!applicationMessage) {
    return;
  }

  applicationMessage.textContent = message;
  applicationMessage.className =
    "course-application-message " + (type || "error");
}

function clearApplicationMessage() {
  if (!applicationMessage) {
    return;
  }

  applicationMessage.textContent = "";
  applicationMessage.className = "course-application-message";
}

function setApplicationLoading(isLoading) {
  if (!applicationSubmitButton) {
    return;
  }

  applicationSubmitButton.disabled = isLoading;
  applicationSubmitButton.textContent = isLoading
    ? "Submitting..."
    : "Submit Application";
}

function normalizePhoneNumber(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function validatePhoneNumber(value) {
  const cleanedValue = String(value || "").replace(/[^\d+]/g, "");
  return cleanedValue.length >= 9;
}

async function submitCourseApplication(event) {
  event.preventDefault();
  clearApplicationMessage();

  if (!applicationForm) {
    return;
  }

  const formData = new FormData(applicationForm);

  const fullName = String(formData.get("full_name") || "").trim();
  const studentPhone = normalizePhoneNumber(
    formData.get("student_phone")
  );
  const parentPhone = normalizePhoneNumber(
    formData.get("parent_phone")
  );
  const ageValue = String(formData.get("age") || "").trim();
  const courseName = String(
    formData.get("course_name") || ""
  ).trim();
  const preferredTime = String(
    formData.get("preferred_time") || ""
  ).trim();
  const additionalMessage = String(
    formData.get("message") || ""
  ).trim();
  const language = String(
    formData.get("language") || "en"
  ).trim();
  const consentAccepted = formData.get("consent") === "on";

  if (!fullName) {
    showApplicationMessage(
      "Please enter your full name.",
      "error"
    );
    return;
  }

  if (!studentPhone) {
    showApplicationMessage(
      "Please enter your phone number.",
      "error"
    );
    return;
  }

  if (!validatePhoneNumber(studentPhone)) {
    showApplicationMessage(
      "Please enter a valid phone number.",
      "error"
    );
    return;
  }

  if (parentPhone && !validatePhoneNumber(parentPhone)) {
    showApplicationMessage(
      "Please enter a valid parent phone number.",
      "error"
    );
    return;
  }

  if (!courseName) {
    showApplicationMessage(
      "Please select a course.",
      "error"
    );
    return;
  }

  if (!consentAccepted) {
    showApplicationMessage(
      "Please confirm that the submitted information is correct.",
      "error"
    );
    return;
  }

  let studentAge = null;

  if (ageValue) {
    studentAge = Number(ageValue);

    if (
      !Number.isInteger(studentAge) ||
      studentAge < 5 ||
      studentAge > 100
    ) {
      showApplicationMessage(
        "Please enter a valid age.",
        "error"
      );
      return;
    }
  }

  const applicationData = {
    full_name: fullName,
    student_phone: studentPhone,
    parent_phone: parentPhone || null,
    age: studentAge,
    course_name: courseName,
    preferred_time: preferredTime || null,
    message: additionalMessage || null,
    language: language,
    status: "new"
  };

  setApplicationLoading(true);

  try {
    // URL va KEY yangilangan o'zgaruvchilardan olindi
    const response = await fetch(
      FORM_SUPABASE_URL + "/rest/v1/applications",
      {
        method: "POST",
        headers: {
          apikey: FORM_SUPABASE_KEY,
          Authorization: "Bearer " + FORM_SUPABASE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(applicationData)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error(
        "Supabase submission error:",
        response.status,
        errorText
      );

      throw new Error(
        "Supabase returned status " + response.status
      );
    }

    applicationForm.reset();

    showApplicationMessage(
      "Your application has been submitted successfully. Prime School will contact you soon.",
      "success"
    );
  } catch (error) {
    console.error("Application submission failed:", error);

    showApplicationMessage(
      "Your application could not be submitted. Please try again.",
      "error"
    );
  } finally {
    setApplicationLoading(false);
  }
}

if (applicationForm) {
  applicationForm.addEventListener(
    "submit",
    submitCourseApplication
  );
}
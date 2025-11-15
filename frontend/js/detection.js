document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const fileUpload = document.getElementById("file-upload");
  const fileName = document.getElementById("file-name");
  const detectBtn = document.getElementById("detect-btn");
  const resultsContainer = document.getElementById("results-container");
  const loading = document.getElementById("loading");
  const results = document.getElementById("results");
  const mediaContainer = document.getElementById("media-container");
  const originalMediaContainer = document.getElementById("original-media-container");
  const processedMediaContainer = document.getElementById("processed-media-container");
  const detectionsList = document.getElementById("detections-list");
  const errorMessage = document.getElementById("error-message");
  const progressBar = document.getElementById("progress");

  // Variables to track video processing
  let videoId = null;
  let videoCheckInterval = null;

  // API endpoint - Point to Flask backend
  const API_BASE_URL = "http://localhost:5000"; // Flask server URL
  const IMAGE_DETECT_URL = `${API_BASE_URL}/api/detect`;
  const VIDEO_DETECT_URL = `${API_BASE_URL}/api/detect_video`;
  const VIDEO_PROGRESS_URL = `${API_BASE_URL}/api/video_progress`;

  console.log("Detection.js loaded successfully");
  console.log("API URLs:", {
    IMAGE_DETECT_URL,
    VIDEO_DETECT_URL,
    VIDEO_PROGRESS_URL,
  });

  // File upload handler
  fileUpload.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      fileName.textContent = `Selected file: ${file.name}`;
      detectBtn.disabled = false;
      console.log(`File selected: ${file.name}, type: ${file.type}`);
      
      // Display preview of the uploaded file
      displayMediaPreview(file);
    } else {
      fileName.textContent = "";
      detectBtn.disabled = true;
      clearMediaPreview();
    }
  });
  
  // Function to display media preview
  function displayMediaPreview(file) {
    // Clear previous preview
    clearMediaPreview();
    
    // Create appropriate element based on file type
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    
    if (isImage) {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      img.onload = () => URL.revokeObjectURL(img.src);
      mediaContainer.appendChild(img);
      
      // Also save to original media container for results view
      saveOriginalMedia(file);
    } else if (isVideo) {
      const video = document.createElement("video");
      video.src = URL.createObjectURL(file);
      video.controls = true;
      video.autoplay = false;
      video.muted = true;
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(video.src);
      };
      mediaContainer.appendChild(video);
      
      // Also save to original media container for results view
      saveOriginalMedia(file);
    }
    
    // Show the results container with the media grid
    resultsContainer.classList.remove("hidden");
    
    // Make sure the original media container is visible
    if (originalMediaContainer) {
      originalMediaContainer.classList.remove("hidden");
    }
  }
  
  // Function to clear media preview
  function clearMediaPreview() {
    mediaContainer.innerHTML = '';
  }

  // Drag and drop functionality
  const dropZone = document.querySelector('label[for="file-upload"]');

  ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, highlight, false);
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, unhighlight, false);
  });

  function highlight() {
    dropZone.classList.add("border-green-500");
  }

  function unhighlight() {
    dropZone.classList.remove("border-green-500");
  }

  dropZone.addEventListener("drop", handleDrop, false);

  function handleDrop(e) {
    const dt = e.dataTransfer;
    const file = dt.files[0];
    if (file) {
      fileUpload.files = dt.files;
      fileName.textContent = `Selected file: ${file.name}`;
      detectBtn.disabled = false;
      
      // Display preview of the dropped file
      displayMediaPreview(file);
    }
  }

  // Detect button handler
  detectBtn.addEventListener("click", async () => {
    const file = fileUpload.files[0];
    if (!file) {
      showError("Please select a file first");
      return;
    }

    console.log("Detect button clicked for file:", file.name);

    // Reset results but keep the original media visible
    resetResults();

    // Show loading state
    showLoading();
    
    // We don't need to save the original media again since it's already displayed
    // from the displayMediaPreview function, but we'll ensure it's visible
    if (originalMediaContainer && originalMediaContainer.innerHTML === "") {
      saveOriginalMedia(file);
    }

    // Determine if it's an image or video
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    console.log(
      `File type: ${isImage ? "image" : isVideo ? "video" : "unknown"}`
    );

    try {
      if (isImage) {
        await processImage(file);
      } else if (isVideo) {
        await processVideo(file);
      } else {
        showError("Unsupported file type. Please upload an image or video.");
        hideLoading();
      }
    } catch (error) {
      console.error("Error processing file:", error);
      showError(`Error processing file: ${error.message || "Unknown error"}`);
      hideLoading();
    }
  });

  // Process image file
  async function processImage(file) {
    console.log("Processing image:", file.name);
    const formData = new FormData();
    formData.append("image", file);
    formData.append("confidence_threshold", 0.25); // Default confidence threshold

    try {
      console.log("Sending request to:", IMAGE_DETECT_URL);
      const response = await fetch(IMAGE_DETECT_URL, {
        method: "POST",
        body: formData,
        // Add CORS headers if needed
        mode: "cors",
      });

      console.log("Response status:", response.status);
      console.log("Response headers:", response.headers);

      const contentType = response.headers.get("content-type");
      console.log("Response content type:", contentType);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: Error detecting fire in image`;
        try {
          const errorText = await response.text();
          console.log("Error response text:", errorText);

          // Try to parse as JSON
          if (contentType && contentType.includes("application/json")) {
            const errorData = JSON.parse(errorText);
            errorMessage = errorData.error || errorMessage;
          } else {
            errorMessage = errorText || errorMessage;
          }
        } catch (e) {
          console.error("Could not parse error response:", e);
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log("Detection response received:", data);
      
      // Display both original and processed images
      displayImageResults(file, data);
    } catch (error) {
      console.error("Error in image processing:", error);
      throw error;
    }
  }

  // Process video file
  async function processVideo(file) {
    const formData = new FormData();
    formData.append("video", file);
    formData.append("confidence_threshold", 0.25); // Default confidence threshold

    try {
      console.log("Sending video to:", VIDEO_DETECT_URL);
      const response = await fetch(VIDEO_DETECT_URL, {
        method: "POST",
        body: formData,
        mode: "cors",
      });

      console.log("Video response status:", response.status);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: Error detecting fire in video`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          const errorText = await response.text();
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log("Video processing started:", data);
      videoId = data.video_id;

      // Start checking for video processing progress
      startVideoProgressChecking();
    } catch (error) {
      console.error("Error in video processing:", error);
      throw error;
    }
  }

  // Check video processing progress
  function startVideoProgressChecking() {
    if (videoCheckInterval) {
      clearInterval(videoCheckInterval);
    }

    videoCheckInterval = setInterval(async () => {
      try {
        const response = await fetch(`${VIDEO_PROGRESS_URL}/${videoId}`, {
          mode: "cors",
        });

        if (!response.ok) {
          throw new Error(
            `HTTP ${response.status}: Error checking video progress`
          );
        }

        const data = await response.json();
        console.log("Progress update:", data);

        // Update loading message with progress
        const loadingText = loading.querySelector("p");
        if (loadingText) {
          loadingText.textContent = `Processing... ${data.progress}%`;
        }
        
        // Update progress bar if available
        if (progressBar && data.progress) {
          progressBar.style.width = `${data.progress}%`;
        }

        // Check if processing is complete
        if (data.status === "completed") {
          clearInterval(videoCheckInterval);
          displayVideoResults(data);
        } else if (data.status === "failed") {
          clearInterval(videoCheckInterval);
          throw new Error(data.error || "Video processing failed");
        }
      } catch (error) {
        console.error("Progress check error:", error);
        clearInterval(videoCheckInterval);
        showError(`Error processing video: ${error.message}`);
        hideLoading();
      }
    }, 2000); // Check every 2 seconds
  }

  // Save original media for display in results
  function saveOriginalMedia(file) {
    const originalMediaContainer = document.getElementById("original-media-container");
    if (!originalMediaContainer) return;
    
    // Clear previous content
    originalMediaContainer.innerHTML = "";
    
    // Create appropriate element based on file type
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    
    if (isImage) {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      img.classList.add("w-full", "h-auto", "object-contain");
      img.alt = "Original image";
      originalMediaContainer.appendChild(img);
    } else if (isVideo) {
      const video = document.createElement("video");
      video.src = URL.createObjectURL(file);
      video.controls = true;
      video.autoplay = false;
      video.muted = true;
      video.classList.add("w-full", "h-auto");
      originalMediaContainer.appendChild(video);
    }
  }
  
  // Display image detection results with enhanced visualization
  function displayImageResults(file, data) {
    console.log("Displaying image results:", data);
    hideLoading();
    results.classList.remove("hidden");
    
    // Make sure the original media is still visible
    if (originalMediaContainer) {
      originalMediaContainer.classList.remove("hidden");
    }
    
    // Display processed image in the processed media container
    if (processedMediaContainer) {
      processedMediaContainer.innerHTML = "";
      processedMediaContainer.classList.remove("hidden");
      
      if (data.processed_image) {
        const img = document.createElement("img");
        img.src = `data:image/jpeg;base64,${data.processed_image}`;
        img.classList.add("w-full", "h-auto", "object-contain");
        img.alt = "Processed image with detections";
        processedMediaContainer.appendChild(img);
        
        // Add zoom functionality
        addImageZoomFunctionality(img);
      } else {
        processedMediaContainer.innerHTML = `
          <div class="text-yellow-500 text-center">
            <p>No processed image available</p>
          </div>
        `;
      }
    }

    // Create image container with before/after comparison
    const imageSection = document.createElement("div");
    imageSection.classList.add("mb-6");

    // Add section title
    const imageTitle = document.createElement("h3");
    imageTitle.classList.add("font-bold", "text-lg", "mb-4");
    imageTitle.textContent = "Detection Results";
    imageSection.appendChild(imageTitle);

    // Create comparison container
    const comparisonContainer = document.createElement("div");
    comparisonContainer.classList.add(
      "grid",
      "grid-cols-1",
      "lg:grid-cols-2",
      "gap-4",
      "mb-4"
    );

    // Original image preview (if available)
    const originalFile = fileUpload.files[0];
    if (originalFile) {
      const originalContainer = document.createElement("div");
      originalContainer.classList.add("text-center");

      const originalTitle = document.createElement("h4");
      originalTitle.classList.add("font-semibold", "mb-2", "text-gray-700");
      originalTitle.textContent = "Original Image";
      originalContainer.appendChild(originalTitle);

      const originalImg = document.createElement("img");
      originalImg.src = URL.createObjectURL(originalFile);
      originalImg.classList.add(
        "w-full",
        "h-auto",
        "max-h-96",
        "object-contain",
        "border",
        "border-gray-300",
        "rounded-lg",
        "shadow-md"
      );
      originalImg.alt = "Original image";
      originalContainer.appendChild(originalImg);

      comparisonContainer.appendChild(originalContainer);
    }

    // Processed image with detections
    const processedContainer = document.createElement("div");
    processedContainer.classList.add("text-center");

    const processedTitle = document.createElement("h4");
    processedTitle.classList.add("font-semibold", "mb-2", "text-gray-700");
    processedTitle.textContent = "Processed Image (with Detections)";
    processedContainer.appendChild(processedTitle);

    // Show loading state for image
    const imageLoadingDiv = document.createElement("div");
    imageLoadingDiv.classList.add(
      "flex",
      "flex-col",
      "items-center",
      "justify-center",
      "h-64",
      "bg-gray-50",
      "border",
      "border-gray-300",
      "rounded-lg"
    );
    imageLoadingDiv.innerHTML = `
      <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-600 mb-2"></div>
      <p class="text-gray-600">Loading processed image...</p>
    `;
    processedContainer.appendChild(imageLoadingDiv);

    const processedImg = document.createElement("img");
    processedImg.classList.add(
      "w-full",
      "h-auto",
      "max-h-96",
      "object-contain",
      "border",
      "border-gray-300",
      "rounded-lg",
      "shadow-md",
      "hidden"
    );
    processedImg.alt = "Processed image with fire/smoke detections";

    // Handle image loading
    processedImg.onload = function () {
      console.log("Processed image loaded successfully");
      imageLoadingDiv.remove();
      processedImg.classList.remove("hidden");

      // Add zoom functionality
      addImageZoomFunctionality(processedImg);

      // Show success message
      showImageLoadSuccess(processedContainer);
    };

    processedImg.onerror = function () {
      console.error("Error loading processed image from base64 data");
      imageLoadingDiv.innerHTML = `
        <div class="text-red-500 text-center">
          <svg class="w-12 h-12 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
          </svg>
          <p>Error loading processed image</p>
        </div>
      `;
      showError("Error displaying processed image");
    };

    // Set the image source
    if (data.processed_image) {
      processedImg.src = `data:image/jpeg;base64,${data.processed_image}`;
    } else {
      imageLoadingDiv.innerHTML = `
        <div class="text-yellow-500 text-center">
          <svg class="w-12 h-12 mx-auto mb-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
          </svg>
          <p>No processed image available</p>
        </div>
      `;
    }

    processedContainer.appendChild(processedImg);
    comparisonContainer.appendChild(processedContainer);

    imageSection.appendChild(comparisonContainer);
    mediaContainer.appendChild(imageSection);

    // Check if we have detections
    if (!data.detections || !Array.isArray(data.detections)) {
      detectionsList.innerHTML =
        '<p class="text-gray-600">No detection data available.</p>';
      console.error("Invalid detections data:", data.detections);
      return;
    }

    // Display detections
    displayDetections(data.detections);
  }

  // Add zoom functionality to processed image
  function addImageZoomFunctionality(img) {
    let isZoomed = false;

    img.style.cursor = "zoom-in";
    img.title = "Click to zoom";

    img.addEventListener("click", function () {
      if (!isZoomed) {
        // Create modal for zoomed image
        const modal = document.createElement("div");
        modal.classList.add(
          "fixed",
          "inset-0",
          "bg-black",
          "bg-opacity-75",
          "z-50",
          "flex",
          "items-center",
          "justify-center",
          "p-4"
        );
        modal.style.cursor = "zoom-out";

        const zoomedImg = document.createElement("img");
        zoomedImg.src = img.src;
        zoomedImg.classList.add("max-w-full", "max-h-full", "object-contain");
        zoomedImg.alt = img.alt;

        modal.appendChild(zoomedImg);
        document.body.appendChild(modal);

        // Close modal on click
        modal.addEventListener("click", function () {
          document.body.removeChild(modal);
          isZoomed = false;
        });

        // Close modal on escape key
        const escapeHandler = function (e) {
          if (e.key === "Escape") {
            document.body.removeChild(modal);
            document.removeEventListener("keydown", escapeHandler);
            isZoomed = false;
          }
        };
        document.addEventListener("keydown", escapeHandler);

        isZoomed = true;
      }
    });
  }

  // Show success message for image loading
  function showImageLoadSuccess(container) {
    const successDiv = document.createElement("div");
    successDiv.classList.add(
      "mt-2",
      "p-2",
      "bg-green-100",
      "border",
      "border-green-400",
      "text-green-700",
      "rounded",
      "text-sm",
      "text-center"
    );
    successDiv.innerHTML = `
      <svg class="w-4 h-4 inline mr-1" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
      </svg>
      Image processed successfully! Click to zoom.
    `;
    container.appendChild(successDiv);

    // Remove success message after 3 seconds
    setTimeout(() => {
      if (successDiv.parentNode) {
        successDiv.remove();
      }
    }, 3000);
  }

  // Display video detection results
  function displayVideoResults(data) {
    console.log("Displaying video results:", data);
    hideLoading();
    results.classList.remove("hidden");
    
    // Make sure the original media is still visible
    if (originalMediaContainer) {
      originalMediaContainer.classList.remove("hidden");
    }
    
    // Display processed video in the processed media container
    if (processedMediaContainer) {
      processedMediaContainer.innerHTML = "";
      processedMediaContainer.classList.remove("hidden");
      
      if (data.processed_video_path) {
        // Create video element
        const video = document.createElement("video");
        video.src = `${API_BASE_URL}/${data.processed_video_path}`;
        video.controls = true;
        video.autoplay = false;
        video.classList.add(
          "w-full",
          "h-auto",
          "border",
          "border-gray-300",
          "rounded-lg",
          "shadow-md"
        );
        video.onerror = function () {
          console.error("Error loading processed video");
          showError("Error loading processed video");
        };
        
        processedMediaContainer.appendChild(video);
      } else {
        processedMediaContainer.innerHTML = `
          <div class="text-yellow-500 text-center">
            <p>No processed video available</p>
          </div>
        `;
      }
    }

    // Display summary if available
    if (data.summary) {
      const summary = document.createElement("div");
      summary.classList.add("mt-4", "p-4", "bg-gray-100", "rounded-lg");
      summary.innerHTML = `
        <h4 class="font-bold text-md mb-2">Detection Summary:</h4>
        <div class="grid grid-cols-2 gap-4">
          <p><span class="font-semibold text-red-600">Fire instances:</span> ${data.summary.fire_count}</p>
          <p><span class="font-semibold text-orange-500">Smoke instances:</span> ${data.summary.smoke_count}</p>
        </div>
      `;
      videoSection.appendChild(summary);
    }
  }

  // Display detection list with enhanced styling
  function displayDetections(detections) {
    if (detections.length === 0) {
      detectionsList.innerHTML = `
        <div class="text-center py-8">
          <svg class="w-16 h-16 mx-auto text-green-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          <p class="text-lg font-semibold text-gray-700">Good News!</p>
          <p class="text-gray-600">No fire or smoke detected in this image.</p>
        </div>
      `;
      return;
    }

    // Count instances of each class
    const classCounts = {};
    let totalConfidence = 0;
    detections.forEach((detection) => {
      if (classCounts[detection.class]) {
        classCounts[detection.class].count++;
        classCounts[detection.class].totalConfidence += detection.confidence;
      } else {
        classCounts[detection.class] = {
          count: 1,
          totalConfidence: detection.confidence,
        };
      }
      totalConfidence += detection.confidence;
    });

    // Display summary with enhanced styling
    const summaryDiv = document.createElement("div");
    summaryDiv.classList.add(
      "mb-6",
      "p-6",
      "bg-gradient-to-r",
      "from-red-50",
      "to-orange-50",
      "rounded-lg",
      "border",
      "border-red-200"
    );

    let summaryHTML = `
      <div class="flex items-center mb-4">
        <svg class="w-6 h-6 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
        </svg>
        <h4 class="font-bold text-xl text-red-700">⚠️ Detection Alert</h4>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    `;

    for (const [className, data] of Object.entries(classCounts)) {
      const avgConfidence = ((data.totalConfidence / data.count) * 100).toFixed(
        1
      );
      const colorClass = className.includes("fire")
        ? "text-red-600"
        : "text-orange-500";
      const bgColorClass = className.includes("fire")
        ? "bg-red-100"
        : "bg-orange-100";

      summaryHTML += `
        <div class="p-4 ${bgColorClass} rounded-lg">
          <p class="text-lg font-bold ${colorClass}">${className.toUpperCase()}</p>
          <p class="text-sm text-gray-700">Count: <span class="font-semibold">${
            data.count
          }</span></p>
          <p class="text-sm text-gray-700">Avg. Confidence: <span class="font-semibold">${avgConfidence}%</span></p>
        </div>
      `;
    }

    summaryHTML += `
      </div>
      <div class="mt-4 text-sm text-gray-600">
        <p><strong>Total Detections:</strong> ${detections.length}</p>
        <p><strong>Overall Confidence:</strong> ${(
          (totalConfidence / detections.length) *
          100
        ).toFixed(1)}%</p>
      </div>
    `;

    summaryDiv.innerHTML = summaryHTML;
    detectionsList.appendChild(summaryDiv);

    // Display individual detections in a collapsible section
    const detailsContainer = document.createElement("div");
    detailsContainer.classList.add("mt-4");

    detections.forEach((detection, index) => {
      const item = document.createElement("div");
      item.classList.add(
        "p-4",
        "border",
        "border-gray-200",
        "rounded-lg",
        "mb-3",
        "hover:shadow-md",
        "transition-shadow",
        "duration-200"
      );

      const colorClass = detection.class.includes("fire")
        ? "text-red-600"
        : "text-orange-500";

      const confidenceBarWidth = Math.round(detection.confidence * 100);
      const confidenceColor =
        detection.confidence > 0.7
          ? "bg-red-500"
          : detection.confidence > 0.5
          ? "bg-yellow-500"
          : "bg-gray-500";

      item.innerHTML = `
        <div class="flex justify-between items-start mb-2">
          <h5 class="font-semibold text-lg">Detection #${index + 1}</h5>
          <span class="px-2 py-1 text-xs font-bold ${colorClass} bg-opacity-20 rounded-full">
            ${detection.class.toUpperCase()}
          </span>
        </div>
        <div class="mb-3">
          <div class="flex justify-between text-sm mb-1">
            <span>Confidence Level</span>
            <span class="font-semibold">${(detection.confidence * 100).toFixed(
              2
            )}%</span>
          </div>
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div class="${confidenceColor} h-2 rounded-full transition-all duration-300" 
                 style="width: ${confidenceBarWidth}%"></div>
          </div>
        </div>
        <div class="text-sm text-gray-600">
          <p><span class="font-semibold">Bounding Box:</span> 
             (${detection.bbox[0]}, ${detection.bbox[1]}) to (${
        detection.bbox[2]
      }, ${detection.bbox[3]})</p>
        </div>
      `;

      detailsContainer.appendChild(item);
    });

    // Add a collapsible details section
    const details = document.createElement("details");
    details.classList.add("mt-4");

    const summaryEl = document.createElement("summary");
    summaryEl.innerHTML = `
      <span class="cursor-pointer font-semibold text-green-600 hover:text-green-800 inline-flex items-center">
        <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
        </svg>
        View Detailed Analysis (${detections.length} detections)
      </span>
    `;

    details.appendChild(summaryEl);
    details.appendChild(detailsContainer);
    detectionsList.appendChild(details);
  }

  // Show loading state
  function showLoading() {
    console.log("Showing loading state");
    resultsContainer.classList.remove("hidden");
    loading.classList.remove("hidden");
    results.classList.add("hidden");
    errorMessage.classList.add("hidden");
    
    // Make sure the original media container remains visible
    if (originalMediaContainer) {
      originalMediaContainer.classList.remove("hidden");
    }
    
    // Make sure the processed media container is cleared but visible
    if (processedMediaContainer) {
      processedMediaContainer.innerHTML = `
        <div class="text-center p-4">
          <p>Processing your media...</p>
        </div>
      `;
      processedMediaContainer.classList.remove("hidden");
    }
    
    // Show progress bar if available
    if (progressBar) {
      progressBar.style.width = "0%";
      progressBar.parentElement.classList.remove("hidden");
    }
  }

  // Hide loading state
  function hideLoading() {
    console.log("Hiding loading state");
    loading.classList.add("hidden");
    
    // Hide progress bar if available
    if (progressBar && progressBar.parentElement) {
      progressBar.parentElement.classList.add("hidden");
    }
  }

  // Show error message
  function showError(message) {
    console.error("Error:", message);
    errorMessage.innerHTML = `
      <div class="flex items-center">
        <svg class="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
        </svg>
        ${message}
      </div>
    `;
    errorMessage.classList.remove("hidden");
    resultsContainer.classList.remove("hidden");
    hideLoading();
  }

  // Reset results
  function resetResults() {
    console.log("Resetting previous results");
    mediaContainer.innerHTML = "";
    detectionsList.innerHTML = "";
    errorMessage.textContent = "";
    errorMessage.classList.add("hidden");
    
    // Clear processed media container but keep original if it exists
    const processedMediaContainer = document.getElementById("processed-media-container");
    if (processedMediaContainer) processedMediaContainer.innerHTML = "";

    // Don't hide the results container as we want to keep the media visible
    // resultsContainer.classList.add("hidden");
    
    // Hide the results section but keep the media grid visible
    results.classList.add("hidden");

    if (videoCheckInterval) {
      clearInterval(videoCheckInterval);
      videoCheckInterval = null;
    }
  }
});

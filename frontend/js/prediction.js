document.addEventListener("DOMContentLoaded", function () {
  const predictionForm = document.getElementById("prediction-form");
  const resultsContainer = document.getElementById("results-container");
  const loading = document.getElementById("loading");
  const results = document.getElementById("results");
  const errorMessage = document.getElementById("error-message");

  // Risk level elements
  const riskProbability = document.getElementById("risk-probability");
  const riskProbabilityBar = document.getElementById("risk-probability-bar");
  const riskLevel = document.getElementById("risk-level");

  // Model insights elements
  const kmeansRiskBar = document.getElementById("kmeans-risk-bar");
  const gmmRiskBar = document.getElementById("gmm-risk-bar");
  const anomalyRiskBar = document.getElementById("anomaly-risk-bar");

  // Recommendations element
  const recommendations = document.getElementById("recommendations");

  // Handle form submission
  predictionForm.addEventListener("submit", function (e) {
    e.preventDefault();

    // Show results container and loading indicator
    resultsContainer.classList.remove("hidden");
    loading.classList.remove("hidden");
    results.classList.add("hidden");
    errorMessage.classList.add("hidden");

    // Get form data
    const formData = new FormData(predictionForm);
    const data = {};

    for (const [key, value] of formData.entries()) {
      data[key] = value;
    }

    // Send to backend API
    fetch("http://localhost:5000/api/predict", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Network response was not ok");
        }
        return response.json();
      })
      .then((data) => {
        displayResults(data);
      })
      .catch((error) => {
        showError(error.message);
      });
  });

  function displayResults(data) {
    // Hide loading indicator and show results
    loading.classList.add("hidden");
    results.classList.remove("hidden");

    // Display fire risk probability
    const probability = Math.round(data.fire_risk_probability * 100);
    riskProbability.textContent = `${probability}%`;
    riskProbabilityBar.style.width = `${probability}%`;

    // Display risk level with appropriate color
    riskLevel.textContent = data.risk_level;

    // Set risk level color
    switch (data.risk_level) {
      case "Very Low":
        riskLevel.className = "text-2xl font-bold text-green-600";
        break;
      case "Low":
        riskLevel.className = "text-2xl font-bold text-green-500";
        break;
      case "Moderate":
        riskLevel.className = "text-2xl font-bold text-yellow-500";
        break;
      case "High":
        riskLevel.className = "text-2xl font-bold text-orange-500";
        break;
      case "Very High":
        riskLevel.className = "text-2xl font-bold text-red-600";
        break;
      default:
        riskLevel.className = "text-2xl font-bold";
    }

    // Display model insights
    const kmeansRisk = Math.round(data.kmeans_risk * 100);
    const gmmRisk = Math.round(data.gmm_risk * 100);
    const anomalyRisk = Math.round(data.anomaly_risk * 100);

    kmeansRiskBar.style.width = `${kmeansRisk}%`;
    gmmRiskBar.style.width = `${gmmRisk}%`;
    anomalyRiskBar.style.width = `${anomalyRisk}%`;

    // Display recommendations based on risk level
    let recommendationText = "";

    switch (data.risk_level) {
      case "Very Low":
        recommendationText = `
                    <p class="text-green-600 font-medium">The fire risk is very low.</p>
                    <ul class="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                        <li>Continue regular monitoring of the area.</li>
                        <li>Maintain standard fire prevention measures.</li>
                        <li>No additional actions required at this time.</li>
                    </ul>
                `;
        break;
      case "Low":
        recommendationText = `
                    <p class="text-green-500 font-medium">The fire risk is low.</p>
                    <ul class="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                        <li>Increase frequency of routine patrols.</li>
                        <li>Ensure all fire prevention equipment is in working order.</li>
                        <li>Review and update fire response plans.</li>
                    </ul>
                `;
        break;
      case "Moderate":
        recommendationText = `
                    <p class="text-yellow-500 font-medium">The fire risk is moderate.</p>
                    <ul class="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                        <li>Implement more frequent monitoring of high-risk areas.</li>
                        <li>Restrict certain activities that could cause fires.</li>
                        <li>Alert local fire departments about increased risk.</li>
                        <li>Prepare for possible evacuation if conditions worsen.</li>
                    </ul>
                `;
        break;
      case "High":
        recommendationText = `
                    <p class="text-orange-500 font-medium">The fire risk is high!</p>
                    <ul class="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                        <li>Activate emergency response teams.</li>
                        <li>Implement strict restrictions on activities that could cause fires.</li>
                        <li>Prepare evacuation plans and routes.</li>
                        <li>Increase surveillance with drones or aircraft if available.</li>
                        <li>Coordinate with local authorities for potential evacuation.</li>
                    </ul>
                `;
        break;
      case "Very High":
        recommendationText = `
                    <p class="text-red-600 font-medium">The fire risk is very high!</p>
                    <ul class="list-disc pl-5 mt-2 space-y-1 text-gray-600">
                        <li>Immediate activation of all emergency protocols.</li>
                        <li>Consider evacuation of vulnerable areas.</li>
                        <li>Deploy all available resources for fire prevention and early detection.</li>
                        <li>Coordinate with regional and national authorities for support.</li>
                        <li>Implement 24/7 monitoring of the entire area.</li>
                        <li>Prepare for immediate response to any fire incidents.</li>
                    </ul>
                `;
        break;
      default:
        recommendationText = "<p>No specific recommendations available.</p>";
    }

    recommendations.innerHTML = recommendationText;
  }

  function showError(message) {
    loading.classList.add("hidden");
    results.classList.add("hidden");
    errorMessage.classList.remove("hidden");
    errorMessage.textContent = `Error: ${message}`;
  }
});

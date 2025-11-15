import pandas as pd
import pickle
import os

def predict_fire_risk(X_new, preprocessor, kmeans_model, gmm_model, isolation_forest, cluster_to_risk):
    """
    Predict fire risk probabilities using multiple models.
    
    Args:
        X_new: New data to predict on
        preprocessor: Fitted preprocessor
        kmeans_model: Fitted KMeans model
        gmm_model: Fitted Gaussian Mixture Model
        isolation_forest: Fitted Isolation Forest model
        cluster_to_risk: Mapping from cluster to risk score
        
    Returns:
        DataFrame with fire risk probabilities
    """
    # Preprocess the data
    X_new_preprocessed = preprocessor.transform(X_new)
    
    # Get KMeans cluster and corresponding risk
    kmeans_clusters = kmeans_model.predict(X_new_preprocessed)
    kmeans_risk = [cluster_to_risk[cluster] for cluster in kmeans_clusters]
    
    # Get GMM probabilities and compute weighted risk
    gmm_probs = gmm_model.predict_proba(X_new_preprocessed)
    gmm_risk = []
    for i in range(len(X_new)):
        # Weight each cluster's risk by its probability
        risk = sum(prob * cluster_to_risk[j] for j, prob in enumerate(gmm_probs[i]))
        gmm_risk.append(risk)
    
    # Get anomaly scores from Isolation Forest
    # Convert from decision_function to probability-like score [0,1]
    anomaly_scores = isolation_forest.decision_function(X_new_preprocessed)
    min_score = min(anomaly_scores)
    max_score = max(anomaly_scores)
    score_range = max_score - min_score
    
    # Handle the case where all scores are the same (avoid division by zero)
    if score_range == 0 or abs(score_range) < 1e-10:
        # If all scores are the same, assign a neutral risk value of 0.5
        isolation_risk = [0.5] * len(anomaly_scores)
    else:
        isolation_risk = [1 - ((score - min_score) / score_range) for score in anomaly_scores]
    
    # Combine model outputs (equal weights for now)
    ensemble_risk = [(k + g + i) / 3 for k, g, i in zip(kmeans_risk, gmm_risk, isolation_risk)]
    
    # Create risk levels
    risk_bins = [0, 0.2, 0.4, 0.6, 0.8, 1.0]
    risk_labels = ['Very Low', 'Low', 'Moderate', 'High', 'Very High']
    
    risk_levels = []
    for risk in ensemble_risk:
        for i in range(len(risk_bins) - 1):
            if risk_bins[i] <= risk <= risk_bins[i + 1]:
                risk_levels.append(risk_labels[i])
                break
        else:
            risk_levels.append('Unknown')
    
    # Create result DataFrame
    results = pd.DataFrame({
        'kmeans_risk': kmeans_risk,
        'gmm_risk': gmm_risk,
        'anomaly_risk': isolation_risk,
        'fire_risk_probability': ensemble_risk,
        'risk_level': risk_levels
    })
    
    return results

def load_models_and_predict(new_data, model_path='fire_risk_models.pkl'):
    """
    Load saved models and make predictions on new data.
    
    Args:
        new_data: DataFrame with the input data
        model_path: Path to the pickled model file
        
    Returns:
        DataFrame with original data and fire risk predictions
    """
    # Load models
    with open(model_path, 'rb') as f:
        models = pickle.load(f)
    
    # Apply the same preprocessing steps
    new_data['date'] = pd.to_datetime(new_data['date'])
    new_data['month'] = new_data['date'].dt.month
    new_data['day'] = new_data['date'].dt.day
    new_data['day_of_year'] = new_data['date'].dt.dayofyear
    new_data['temp_range'] = new_data['max_temperature'] - new_data['min_temperature']
    
    # Extract features
    X_new = new_data[models['feature_columns'] + models['categorical_columns']].copy()
    
    # Make predictions
    predictions = predict_fire_risk(
        X_new, 
        models['preprocessor'], 
        models['kmeans_model'], 
        models['gmm_model'], 
        models['isolation_forest'], 
        models['cluster_to_risk']
    )
    
    # Combine with original data
    result = pd.concat([new_data, predictions], axis=1)
    return result
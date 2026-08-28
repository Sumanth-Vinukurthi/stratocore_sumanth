from Services.llm import PROJECT_ROOT,MiniLM_model
import joblib
from fastapi import FastAPI
import truststore
truststore.inject_into_ssl()


classifier = joblib.load(str(PROJECT_ROOT/"ML_classifier"/"query_classifier.pkl"))


app = FastAPI()

@app.post("/predict")
def classify_query(query):

    embedding = MiniLM_model.encode([query])

    prediction = classifier.predict(embedding)[0]

    probabilities = classifier.predict_proba(embedding)[0]
    confidence = float(probabilities.max())

    return {
        "prediction":prediction,
        "confidence":confidence
        }


from sentence_transformers import SentenceTransformer

embedder = SentenceTransformer("all-MiniLM-L6-v2")


def calcular_embedding(texto: str) -> list[float]:
    return embedder.encode(texto).tolist()
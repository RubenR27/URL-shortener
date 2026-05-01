# 🔗 url-shortener-k8s

> A production-style URL shortener built on Kubernetes, using Redis as a persistent key-value store. A hands-on project to understand StatefulSets, Persistent Volume Claims, Helm, and Ingress routing in a real cluster.

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![K3s](https://img.shields.io/badge/cluster-k3s-blue)
![Python](https://img.shields.io/badge/python-3.11-blue)
![Redis](https://img.shields.io/badge/redis-7.x-red)
![Helm](https://img.shields.io/badge/helm-3.x-blueviolet)

---

## 📸 Screenshots

> _Coming soon — screenshots of the UI, Redis Insight key explorer, and Traefik dashboard will be added here._

---

## 📖 What is this project?

**url-shortener-k8s** is a URL shortening service — think bit.ly — deployed entirely on Kubernetes. When you POST a long URL, the API generates a short random code, stores it in Redis, and returns a short link. When someone visits that short link, the API looks up the code in Redis and issues a 301 redirect.

The real goal of the project is not the URL shortener itself, but everything around it: learning how to run a stateful database inside Kubernetes, how to persist data across pod restarts using PVCs, how to expose services cleanly with Ingress, and how to use Helm to deploy third-party workloads.

---

## 🏗️ Architecture

```
                  ┌──────────────────────────────────────────┐
                  │              k3s cluster                  │
                  │                                           │
  HTTP request    │  ┌─────────────────┐    ┌─────────────┐  │
 ───────────────▶ │  │  url-shortener  │───▶│    Redis    │  │
  (Traefik)       │  │   (FastAPI)     │    │ (StatefulSet│  │
                  │  │                 │◀───│  + PVC)     │  │
                  │  │  POST /shorten  │    └─────────────┘  │
                  │  │  GET  /{code}   │          │           │
                  │  └─────────────────┘    Persistent       │
                  │           │             Volume Claim      │
                  │    Ingress (Traefik)                      │
                  │  tu-acortador.local                       │
                  └──────────────────────────────────────────┘
```

**Request flow:**

1. User POSTs a long URL → API generates a 6-char random code → stored in Redis as `code → url`
2. User visits `tu-acortador.local/abc123` → API fetches the URL from Redis → 301 redirect
3. If the Redis pod restarts → data survives because it is written to a Persistent Volume

---

## 🛠️ Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Cluster | **k3s** | Lightweight Kubernetes, ideal for self-hosted servers |
| Backend | **FastAPI** (Python) | Fast, async, minimal boilerplate |
| Database | **Redis 7** | Sub-millisecond key-value lookups, perfect for short codes |
| Redis deployment | **Helm + Bitnami chart** | Production-ready Redis with one command |
| Persistence | **PVC (Persistent Volume Claim)** | Data survives pod restarts and rescheduling |
| Workload type | **StatefulSet** | Guarantees stable network identity and ordered pod management for Redis |
| External access | **Ingress (Traefik)** | Built into k3s, routes `tu-acortador.local` to the app |
| GUI | **Redis Insight** | Visual explorer to inspect keys in real time |

---

## 📁 Project Structure

```
url-shortener-k8s/
├── app/
│   ├── main.py                  # FastAPI app — POST /shorten, GET /{code}
│   └── redis_client.py          # Redis connection and helper functions
├── chart/
│   ├── Chart.yaml               # Chart metadata (name, version, dependencies)
│   ├── values.yaml              # Default values — Redis config, replicas, ingress host
│   ├── values.dev.yaml          # Overrides for local development
│   ├── values.prod.yaml         # Overrides for production
│   └── templates/
│       ├── deployment.yaml      # FastAPI app Deployment
│       ├── service.yaml         # ClusterIP Service for the app
│       ├── ingress.yaml         # Traefik Ingress — tu-acortador.local
│       ├── _helpers.tpl         # Helm template helpers (labels, names)
│       └── NOTES.txt            # Post-install instructions printed by Helm
├── Dockerfile                   # App image
├── requirements.txt             # Python dependencies
└── README.md
```

---

## ⚙️ Concepts Covered

### StatefulSet vs Deployment

A regular `Deployment` is fine for stateless workloads — any pod is interchangeable. Redis is stateful: it needs a stable identity and a persistent disk. A `StatefulSet` guarantees that each pod gets a fixed name (e.g. `redis-0`) and that its storage follows it even if the pod is rescheduled to a different node.

### Persistent Volume Claims (PVC)

A PVC is how a pod asks Kubernetes for disk space. When Redis writes data to disk, it writes to a directory that is backed by a PVC. If the pod is killed, the data stays on the volume and the new pod re-attaches to it automatically.

```yaml
volumeMounts:
  - name: redis-data
    mountPath: /data
volumeClaimTemplates:
  - metadata:
      name: redis-data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 1Gi
```

### Helm

Helm is the package manager for Kubernetes. Instead of writing your own Redis YAML from scratch, you install a battle-tested chart maintained by Bitnami. One command deploys Redis with authentication, persistence, readiness probes, and more — all configurable via a `values.yaml` file.

### Ingress with Traefik

k3s ships with Traefik as the default Ingress controller. An `Ingress` resource tells Traefik how to route incoming HTTP requests to the right service based on the hostname or path — no NodePort or manual port-forwarding needed.

### Redis as a Cache vs. Persistent Store

By default Redis stores data in memory. Enabling `appendonly yes` (AOF persistence) or RDB snapshots makes Redis write to disk periodically. Combined with a PVC, this ensures your short links survive any pod or node failure.

---

## 🚀 Deployment Walkthrough

### Prerequisites

- k3s installed and running
- `kubectl` configured
- Helm 3 installed (`curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash`)

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/url-shortener-k8s.git
cd url-shortener-k8s
```

### 2. Deploy Redis with Helm

```bash
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update

helm install redis bitnami/redis \
  --set auth.enabled=false \
  --set master.persistence.enabled=true \
  --set master.persistence.size=1Gi
```

Verify Redis is running:

```bash
kubectl get pods -l app.kubernetes.io/name=redis
kubectl get pvc
```

> **Alternative — no Helm:** apply the manual StatefulSet YAML included in the repo:
> ```bash
> kubectl apply -f k8s/redis-pvc.yaml
> kubectl apply -f k8s/redis-statefulset.yaml
> ```

### 3. Build and load the app image

```bash
docker build -t url-shortener:latest .

# Import into k3s without a registry:
docker save url-shortener:latest | k3s ctr images import -
```

### 4. Deploy the app

```bash
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
```

Verify:

```bash
kubectl get pods
kubectl logs -f deployment/url-shortener
```

### 5. Configure Ingress

```bash
kubectl apply -f k8s/ingress.yaml
```

Add the entry to `/etc/hosts` on your machine (or local DNS):

```
<server-IP>  tu-acortador.local
```

Test it:

```bash
# Shorten a URL
curl -X POST http://tu-acortador.local/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/very/long/path"}'
# → {"code": "abc123", "short_url": "http://tu-acortador.local/abc123"}

# Follow the redirect
curl -L http://tu-acortador.local/abc123
```

### 6. (Optional) Redis Insight GUI

```bash
kubectl run redis-insight \
  --image=redislabs/redisinsight:latest \
  --port=8001

kubectl expose pod redis-insight \
  --type=NodePort --port=8001
```

Open `http://<server-IP>:<nodeport>` and connect to `redis-master:6379`.

---

## 🔌 API Endpoints

| Method | Route | Description |
|---|---|---|
| `POST` | `/shorten` | Accepts `{"url": "..."}`, returns a short code |
| `GET` | `/{code}` | Redirects (301) to the original URL |
| `GET` | `/healthz` | Health check for liveness/readiness probes |

### Example

```bash
# POST /shorten
curl -X POST http://tu-acortador.local/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/"}'

# Response
{
  "code": "k8xp2m",
  "short_url": "http://tu-acortador.local/k8xp2m",
  "original_url": "https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/"
}
```

---

## 🔒 Redis Persistence — Key Configuration

The Redis instance is configured with AOF persistence so that data survives restarts:

```yaml
# redis.conf (or Helm values)
appendonly yes
appendfsync everysec
```

This means Redis flushes to disk every second. Combined with the PVC, your short links are safe even if the pod is killed, the node reboots, or you upgrade the Redis image.

---

## 🗺️ Roadmap

- [ ] Core API — `POST /shorten` storing code + URL in Redis
- [ ] Redirect — `GET /{code}` with 301 redirect
- [ ] Redis deployed via Helm with persistence enabled
- [ ] StatefulSet + PVC for Redis (manual YAML alternative)
- [ ] Traefik Ingress for `tu-acortador.local`
- [ ] livenessProbe and readinessProbe on the app
- [ ] Click counter — increment a Redis counter on each redirect
- [ ] Expiry — set a TTL on keys so links expire automatically
- [ ] Frontend — simple web form to shorten URLs without curl
- [ ] Redis Insight deployment as a sidecar tool
- [ ] Horizontal scaling of the app (Redis as shared backend)

---

## 📚 Resources

- [Redis Documentation](https://redis.io/docs/)
- [Redis Persistence — AOF & RDB explained](https://redis.io/docs/management/persistence/)
- [Bitnami Redis Helm Chart](https://artifacthub.io/packages/helm/bitnami/redis)
- [Kubernetes StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
- [Kubernetes Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Traefik Ingress on k3s](https://docs.k3s.io/networking/networking-services)
- [Helm — The Kubernetes Package Manager](https://helm.sh/docs/)
- [Redis Insight GUI](https://redis.io/insight/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)

---

## 👤 Author

Personal project for learning stateful workloads, persistence, and Helm in Kubernetes.

> _"Kubernetes doesn't care that your database is special — teach it how to treat it right."_

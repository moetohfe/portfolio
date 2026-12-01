"""Detroit 311 Service Request Dashboard (Streamlit).

Run:  streamlit run app.py
"""
from __future__ import annotations

import sqlite3

import pandas as pd
import plotly.express as px
import streamlit as st

from src.config import DATASET_PAGE, DB_PATH

st.set_page_config(page_title="Detroit 311 Dashboard", page_icon="🏙️", layout="wide")

PRIMARY = "#F6B53D"   # amber: matches the story page
ACCENT = "#34D3B4"    # teal
AMBER_SCALE = [[0, "#141C30"], [0.35, "#5A4520"], [0.7, "#C98E2E"], [1, "#F6B53D"]]
DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
PLOT_LAYOUT = dict(margin=dict(l=10, r=10, t=48, b=10), font=dict(size=13, color="#C3CCDA"),
                   title_font=dict(size=17, color="#FFFFFF"), template="plotly_dark",
                   paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
                   xaxis=dict(gridcolor="rgba(255,255,255,0.06)"), yaxis=dict(gridcolor="rgba(255,255,255,0.06)"))

CSS = """
<style>
#MainMenu, footer {visibility: hidden;}
.block-container {padding-top: 2.2rem; max-width: 1250px;}
.hero {padding: 34px 36px; border-radius: 20px; margin-bottom: 22px;
  background: radial-gradient(700px 300px at 85% 120%, rgba(240,122,58,.35), transparent 60%),
              linear-gradient(135deg, #0E1730, #121A2D 60%, #1A2440);
  border: 1px solid rgba(255,255,255,.08);}
.hero .eyebrow {color:#F6B53D; font-size:12px; letter-spacing:.18em; text-transform:uppercase; font-weight:700;}
.hero h1 {font-size: 2.6rem; line-height:1.05; margin: 10px 0 8px; font-weight: 800; letter-spacing:-.02em;}
.hero h1 span {background: linear-gradient(90deg,#fff,#F6B53D 70%,#F07A3A); -webkit-background-clip:text; color:transparent;}
.hero p {color:#C3CCDA; max-width: 760px; margin:0;}
.hero a {display:inline-block; margin-top:16px; padding:9px 16px; border-radius:10px; background:#F6B53D;
  color:#111 !important; font-weight:700; text-decoration:none; font-size:14px;}
[data-testid="stMetric"] {background: linear-gradient(180deg,#121A2D,#0F172A); border:1px solid rgba(255,255,255,.08);
  border-radius:16px; padding:18px 20px;}
[data-testid="stMetricValue"] {font-weight:800; letter-spacing:-.02em;}
[data-testid="stMetricLabel"] {color:#8C98AD;}
[data-testid="stPlotlyChart"] {background: linear-gradient(180deg,#121A2D,#0F172A); border:1px solid rgba(255,255,255,.08);
  border-radius:16px; padding:8px 10px;}
.stTabs [data-baseweb="tab-list"] {gap: 6px;}
.stTabs [data-baseweb="tab"] {background:#121A2D; border-radius:10px 10px 0 0; padding:8px 16px;}
</style>
"""


COLUMNS = ("issue_id, issue_type, status, created_at, closed_at, days_to_close, address, neighborhood, "
           "council_district, latitude, longitude, is_closed, created_dow, created_hour")


@st.cache_data(show_spinner="Loading Detroit 311 data...")
def load_data(db_version: float) -> pd.DataFrame:
    """db_version (the file's modified time) makes the cache refresh after the pipeline re-runs."""
    with sqlite3.connect(DB_PATH) as con:
        df = pd.read_sql_query(f"SELECT {COLUMNS} FROM issues", con, parse_dates=["created_at", "closed_at"])
    df["issue_type"] = df["issue_type"].fillna("Unknown")
    return df


if not DB_PATH.exists():
    st.error("No database found. Run `python run_pipeline.py` first to download and process the data.")
    st.stop()

df = load_data(DB_PATH.stat().st_mtime)

# ---------------------------------------------------------------- sidebar filters
st.sidebar.header("Filters")
min_d, max_d = df["created_at"].min().date(), df["created_at"].max().date()
default_start = max(min_d, (pd.Timestamp(max_d) - pd.DateOffset(years=2)).date())
date_range = st.sidebar.date_input("Date range", (default_start, max_d), min_value=min_d, max_value=max_d)
if isinstance(date_range, tuple) and len(date_range) == 2:
    start, end = date_range
else:
    start, end = default_start, max_d

type_counts = df["issue_type"].value_counts()
types = st.sidebar.multiselect("Issue types", type_counts.index.tolist(), placeholder="All issue types")

districts = sorted(int(d) for d in df["council_district"].dropna().unique())
sel_districts = st.sidebar.multiselect("Council districts", districts, placeholder="All districts")

mask = df["created_at"].dt.date.between(start, end)
if types:
    mask &= df["issue_type"].isin(types)
if sel_districts:
    mask &= df["council_district"].isin(sel_districts)
f = df[mask]

st.sidebar.markdown("---")
st.sidebar.caption(f"Source: [City of Detroit Open Data Portal]({DATASET_PAGE}). Improve Detroit issues.")

# ---------------------------------------------------------------- header + KPIs
st.markdown(CSS, unsafe_allow_html=True)
st.markdown(
    f"""<div class="hero"><div class="eyebrow">Interactive dashboard · Detroit, Michigan</div>
    <h1><span>{len(df):,}</span> calls for help</h1>
    <p>How quickly does Detroit respond when residents report potholes, illegal dumping, broken streetlights and
    other non-emergency problems? Explore every request submitted through the city's Improve Detroit app,
    from intake to resolution.</p>
    <a href="app/static/detroit_311_report.html" target="_blank">📖 Read the data story →</a></div>""",
    unsafe_allow_html=True,
)

if f.empty:
    st.warning("No requests match these filters.")
    st.stop()

closed = f[f["is_closed"] == 1]
k1, k2, k3, k4 = st.columns(4)
k1.metric("Requests", f"{len(f):,}")
k2.metric("Closed", f"{100 * f['is_closed'].mean():.0f}%")
k3.metric("Median days to close", f"{closed['days_to_close'].median():.1f}" if len(closed) else "–")
k4.metric("Issue types", f"{f['issue_type'].nunique():,}")
top_issue = f["issue_type"].value_counts()
st.caption(f"Most reported: **{top_issue.index[0]}** ({100 * top_issue.iloc[0] / len(f):.0f}% of requests in this selection)")

tab_overview, tab_speed, tab_map, tab_data = st.tabs(["📈 Overview", "⏱️ Response time", "🗺️ Map", "📋 Data"])

# ---------------------------------------------------------------- overview
with tab_overview:
    monthly = f.set_index("created_at").resample("MS").size().rename("requests").reset_index()
    # Drop partial months at the edges of the selection so the trend line doesn't dip artificially.
    first_full = pd.Timestamp(start) if pd.Timestamp(start).day == 1 else (pd.Timestamp(start) + pd.offsets.MonthBegin(1))
    last_full = (pd.Timestamp(end) + pd.Timedelta(days=1) - pd.offsets.MonthBegin(1)) - pd.offsets.MonthBegin(1)
    if (pd.Timestamp(end) + pd.Timedelta(days=1)).day == 1:
        last_full = pd.Timestamp(end).replace(day=1)
    trimmed = monthly[(monthly["created_at"] >= first_full) & (monthly["created_at"] <= last_full)]
    if len(trimmed) >= 3:
        monthly = trimmed.reset_index(drop=True)
    monthly["rolling"] = monthly["requests"].rolling(3, min_periods=1).mean()
    fig = px.line(monthly, x="created_at", y="requests", title="Requests per month (complete months only)",
                  labels={"created_at": "", "requests": "Requests"})
    fig.update_traces(line_color=PRIMARY, name="Monthly", showlegend=True)
    fig.add_scatter(x=monthly["created_at"], y=monthly["rolling"], name="3-month average",
                    line=dict(color=ACCENT, dash="dot"))
    fig.update_layout(**PLOT_LAYOUT, legend=dict(orientation="h", yanchor="bottom", y=1.0, xanchor="right", x=1, title=None))
    st.plotly_chart(fig)

    top = f["issue_type"].value_counts().head(12).sort_values().reset_index()
    top.columns = ["issue_type", "requests"]
    fig = px.bar(top, x="requests", y="issue_type", orientation="h", title="Top issue types",
                 labels={"issue_type": "", "requests": "Requests"}, color_discrete_sequence=[PRIMARY])
    fig.update_layout(**PLOT_LAYOUT, height=440)
    st.plotly_chart(fig)

    heat = (f.groupby(["created_dow", "created_hour"]).size().unstack(fill_value=0)
              .reindex(DAY_ORDER).fillna(0))
    heat.columns = [f"{h % 12 or 12}{'a' if h < 12 else 'p'}" for h in heat.columns.astype(int)]
    fig = px.imshow(heat, aspect="auto", color_continuous_scale=AMBER_SCALE, title="When residents report (Detroit local time)",
                    labels=dict(x="Hour of day", y="", color="Requests"))
    fig.update_layout(**PLOT_LAYOUT, height=340)
    st.plotly_chart(fig)

    if f["council_district"].notna().any():
        dist = (f.dropna(subset=["council_district"]).groupby("council_district")
                  .agg(requests=("issue_type", "size"), median_days=("days_to_close", "median")).reset_index())
        dist["council_district"] = "District " + dist["council_district"].astype(int).astype(str)
        fig = px.bar(dist, x="council_district", y="requests", color="median_days",
                     color_continuous_scale=AMBER_SCALE, title="Requests by council district (color = median days to close)",
                     labels={"council_district": "", "requests": "Requests", "median_days": "Median days"})
        fig.update_layout(**PLOT_LAYOUT)
        st.plotly_chart(fig)

# ---------------------------------------------------------------- response time
with tab_speed:
    if closed.empty:
        st.info("No closed requests in this selection.")
    else:
        perf = (closed.groupby("issue_type")["days_to_close"]
                .agg(median="median", p90=lambda s: s.quantile(0.9), n="size").reset_index())
        perf = perf[perf["n"] >= 30].sort_values("median").tail(15)
        fig = px.bar(perf, x="median", y="issue_type", orientation="h",
                     title="Median days to close by issue type (types with 30+ closed requests)",
                     hover_data={"p90": ":.1f", "n": ":,"},
                     labels={"median": "Median days to close", "issue_type": "", "p90": "90th percentile", "n": "Closed"},
                     color_discrete_sequence=[ACCENT])
        fig.update_layout(**PLOT_LAYOUT, height=520)
        st.plotly_chart(fig)

        c1, c2 = st.columns(2)
        clip = closed["days_to_close"].quantile(0.95)
        fig = px.histogram(closed[closed["days_to_close"] <= clip], x="days_to_close", nbins=60,
                           title="Distribution of days to close (bottom 95%)",
                           labels={"days_to_close": "Days to close"}, color_discrete_sequence=[PRIMARY])
        fig.update_layout(**PLOT_LAYOUT, yaxis_title="Requests")
        c1.plotly_chart(fig)

        trend = closed.set_index("created_at").resample("QS")["days_to_close"].median().reset_index()
        fig = px.line(trend, x="created_at", y="days_to_close", markers=True,
                      title="Is the city getting faster? Median days to close by quarter",
                      labels={"created_at": "", "days_to_close": "Median days"})
        fig.update_traces(line_color=ACCENT)
        fig.update_layout(**PLOT_LAYOUT)
        c2.plotly_chart(fig)
        st.caption("Recent quarters look faster partly because slow tickets from those quarters are still open.")

# ---------------------------------------------------------------- map
with tab_map:
    geo = f.dropna(subset=["latitude", "longitude"])
    if geo.empty:
        st.info("No requests with coordinates in this selection.")
    else:
        sample = geo.sample(min(len(geo), 20_000), random_state=0)
        map_kwargs = dict(lat="latitude", lon="longitude", radius=3, zoom=10, opacity=0.75,
                          color_continuous_scale="YlOrRd", center={"lat": 42.36, "lon": -83.10},
                          hover_data={"issue_type": True}, height=650,
                          title=f"Request density ({len(sample):,} mapped requests)")
        if hasattr(px, "density_map"):   # Plotly >= 5.24 (MapLibre, no token needed)
            fig = px.density_map(sample, map_style="carto-darkmatter", **map_kwargs)
        else:                            # older Plotly
            fig = px.density_mapbox(sample, mapbox_style="carto-darkmatter", **map_kwargs)
        fig.update_layout(margin=dict(l=0, r=0, t=40, b=0), coloraxis_showscale=False)
        st.caption("Each point is one request (random sample of up to 20,000). Brighter red = more requests nearby.")
        st.plotly_chart(fig)
        if f["neighborhood"].notna().any():
            st.subheader("Top neighborhoods")
            nb = (f.dropna(subset=["neighborhood"]).groupby("neighborhood")
                    .agg(requests=("issue_type", "size"), pct_closed=("is_closed", "mean"),
                         median_days=("days_to_close", "median"))
                    .sort_values("requests", ascending=False).head(15))
            nb["pct_closed"] = (100 * nb["pct_closed"]).round(0)
            st.dataframe(nb)

# ---------------------------------------------------------------- data
with tab_data:
    cols = ["issue_id", "issue_type", "status", "created_at", "closed_at", "days_to_close",
            "address", "neighborhood", "council_district"]
    cols = [c for c in cols if c in f.columns]
    st.dataframe(f[cols].sort_values("created_at", ascending=False).head(5000))
    st.download_button("Download filtered data (CSV)", f[cols].to_csv(index=False).encode(),
                       "detroit_311_filtered.csv", "text/csv")

st.markdown("---")
st.caption("Built by Mohammad Tohfe · Python, SQL (SQLite), pandas, Plotly, Streamlit")

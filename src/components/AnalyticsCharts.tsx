import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type Activity = { name: string; value: number }
type Distribution = { name: string; value: number }
const colors = ['#7454e8', '#4b8ee8', '#e879a2', '#51ae88', '#e5a545', '#8a72c9']

export function DashboardCharts({ activity, distribution }: { activity: Activity[]; distribution: Distribution[] }) {
  const total = distribution.reduce((sum, item) => sum + item.value, 0)
  return <section className="chart-grid">
    <article className="card">
      <div className="card-head"><div><h3>Content activity</h3><p>AI generations per day · last 7 days</p></div></div>
      <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={activity}>
        <defs><linearGradient id="activity-color" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#7454e8" stopOpacity={.28}/><stop offset="95%" stopColor="#7454e8" stopOpacity={0}/></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Area type="monotone" dataKey="value" stroke="#7454e8" fill="url(#activity-color)"/>
      </AreaChart></ResponsiveContainer></div>
    </article>
    <article className="card">
      <div className="card-head"><div><h3>Content types</h3><p>Saved content distribution</p></div></div>
      <div className="pie-wrap">{total?<ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={4}>{distribution.map((item,index)=><Cell key={item.name} fill={colors[index%colors.length]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer>:<div className="empty-chart">No saved content yet</div>}<div className="pie-total"><strong>{total}</strong><span>Saved items</span></div></div>
    </article>
  </section>
}

export function UsageBarChart({ data }: { data: Activity[] }) {
  return <div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}>
    <CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" name="Generations" fill="#7454e8" radius={[5,5,0,0]}/>
  </BarChart></ResponsiveContainer></div>
}

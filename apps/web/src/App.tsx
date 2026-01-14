import { Link, Outlet } from '@tanstack/react-router'

export default function App() {
  return (
    <>
      <div style={{ padding: '20px', borderBottom: '1px solid #ccc', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>Novel Editor Demo</h1>
        <nav style={{ marginTop: '10px' }}>
          <Link to="/" style={{ marginRight: '10px' }}>Home</Link>
        </nav>
      </div>
      <div style={{ padding: '0 20px' }}>
        <Outlet />
      </div>
    </>
  )
}

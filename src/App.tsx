import './App.css'
import {BrowserRouter, Route, Routes} from 'react-router-dom'
import Home from "./Home.tsx";
import Pantry from "./Pantry.tsx";
import Add from "./Add.tsx";
import Sidebar from './components/Sidebar'

function App () {
    return (
        <BrowserRouter>
            <div className="app-layout">
                <Sidebar />
                <main className="main">
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/pantry" element={<Pantry />} />
                        <Route path="/add" element={<Add />} />
                    </Routes>
                </main>
            </div>
        </BrowserRouter>

    );
}

export default App

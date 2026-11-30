import { useState } from "react";
import { NavLink } from "react-router-dom";

const Sidebar = () => {
    const [open, setOpen] = useState(true);


    return (
        <aside className={`sidebar ${open ? 'open' : 'closed'}`}>
            <div className="sidebar-head">
                <NavLink className="brand" to="/" aria-label="What's Cooking home">
                    <span className="brand-mark" aria-hidden="true">W</span>
                    {open && <span className="brand-name">What's <span>Cooking</span></span>}
                </NavLink>

                {open && (
                    <>
                        <p className="sidebar-caption">A happier kitchen starts here.</p>
                        <nav className="sidebar-nav" aria-label="Main navigation">
                            <NavLink to="/" end>
                                <span className="nav-icon" aria-hidden="true">⌂</span>
                                <span>Home</span>
                            </NavLink>
                            <NavLink to="/pantry">
                                <span className="nav-icon" aria-hidden="true">▤</span>
                                <span>Pantry</span>
                            </NavLink>
                            <NavLink to="/add">
                                <span className="nav-icon" aria-hidden="true">＋</span>
                                <span>Add Recipe</span>
                            </NavLink>
                        </nav>
                        <div className="sidebar-note">
                            <span aria-hidden="true">✳</span>
                            <p>Good food, made a little easier.</p>
                        </div>
                    </>
                )}

                <button
                    className="toggle-button"
                    type="button"
                    onClick={() => setOpen(!open)}
                    aria-label={open ? 'Close sidebar' : 'Open sidebar'}
                    aria-expanded={open}
                >
                    <span aria-hidden="true">{open ? '‹' : '›'}</span>
                    {open && <span>Close</span>}
                </button>
            </div>
        </aside>
    )
}

export default Sidebar;
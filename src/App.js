import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./Components/Sidebar/Sidebar";
import "./App.css";

import Dashboard from "./Pages/Dashboard/Dashboard";
import School from "./Pages/School/School";
import College from "./Pages/College/College";
import College1 from "./Pages/College/College1";
import Course from "./Pages/Course/Course";
import Exam from "./Pages/Exam/Exam";
import IQ from "./Pages/IQ/IQ";
import ExtraSkill from "./Pages/ExtraSkill/ExtraSkill";
import OnlineTutorials from "./Pages/OnlineTutorials/OnlineTutorials";
import TopRated from "./Pages/TopRated/TopRated";
import Advertisement from "./Pages/Advertisement/Advertisement";

function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar />
        <div className="page-content">
          <Routes>

            {/* default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" />} />
            <Route path="/ad" element={<Advertisement />} />


            

            <Route path="/school" element={<School />} />
            <Route path="/college" element={<College />} />
            <Route path="/college/:id" element={<College1 />} />
            <Route path="/course" element={<Course />} />
            <Route path="/exam" element={<Exam />} />
            <Route path="/iq" element={<IQ />} />
            <Route path="/extra-skill" element={<ExtraSkill />} />
            <Route path="/online-tutorials" element={<OnlineTutorials />} />
            <Route path="/top-rated" element={<TopRated />} />

          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;

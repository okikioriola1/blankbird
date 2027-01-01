"use client";
import {useState} from "react";
import {ArrowLeft, ArrowRight, FileText, RotateCcw} from "lucide-react";

const fields = ["Full name", "City", "Favourite activity"];
const prompts = ["What’s your full name?", "Where do you live?", "What do you enjoy doing?"];

export default function Demo(){
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState(["Maya Chen","London","Cycling"]);
  const done=index===fields.length;
  return <section className="bb-stage" aria-label="Interactive example">
    <div className="bb-tablet">
      <div className="bb-bar"><span className="bb-logo">blankbird.</span>Interactive demo</div>
      <div className="bb-screen">
        <form onSubmit={event=>{
          event.preventDefault();
          if(done) setAnswers(["Maya Chen","London","Cycling"]);
          setIndex(done?0:index+1);
        }}>
          <span aria-live="polite">{done?"Demo complete":"Question "+(index+1)+" of 3"}</span>
          <div className="bb-dots">{fields.map((label,i)=><i key={label} style={{background:i<=index?"#737d59":"#e9e8e2"}}/>)}</div>
          {done?<h3>Ready for your own PDF?</h3>:<label>{prompts[index]}<input key={index} maxLength={32} required value={answers[index]} onChange={e=>setAnswers(answers.map((v,i)=>i===index?e.target.value:v))}/></label>}
          <div className="bb-controls">
            {done?<><button aria-label="Restart demo"><RotateCcw/></button><a href="/fill" className="bb-action">Open app <ArrowRight/></a></>:<>
            <button type="button" disabled={!index} aria-label="Previous question" onClick={()=>setIndex(index-1)}><ArrowLeft/></button>
            <button className="bb-action">Next <ArrowRight/></button></>}
          </div>
        </form>
        <div className="bb-paper"><article>
          <h3><FileText/> Membership application</h3>
          {fields.map((label,i)=><div key={label} className={index===i?"bb-current":""}><strong>{label}</strong><span>{i<=index?answers[i]:""}</span></div>)}
        </article></div>
      </div>
    </div>
  </section>;
}

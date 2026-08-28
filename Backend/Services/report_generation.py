import re,traceback
from Utils.dashboard import update_dashboard

def format_markdown(line: str):

    # Bold
    line = re.sub(
        r"\*\*(.+?)\*\*",
        r"<b>\1</b>",
        line
    )

    # Italic
    line = re.sub(
        r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)",
        r"<i>\1</i>",
        line
    )

    return line


####### Report pdf generation function ##################

from reportlab.platypus import SimpleDocTemplate, Paragraph,Spacer
from reportlab.lib.styles import getSampleStyleSheet
import os

def save_text_as_pdf(text: str, output_path: str):

    try:

        os.makedirs(os.path.dirname(output_path), exist_ok=True)

        doc = SimpleDocTemplate(output_path)
        styles = getSampleStyleSheet()

        story = []

        for line in text.splitlines():

            line = line.strip()

            # Empty line
            if not line:
                story.append(Spacer(1, 8))
                continue

            line = format_markdown(line)

            # -------- Headings --------

            if line.startswith("### "):
                story.append(
                    Paragraph(line[4:], styles["Heading3"])
                )
                continue

            if line.startswith("## "):
                story.append(
                    Paragraph(line[3:], styles["Heading2"])
                )
                continue

            if line.startswith("# "):
                story.append(
                    Paragraph(line[2:], styles["Heading1"])
                )
                continue

            # -------- Bullets --------

            if line.startswith("- "):
                story.append(
                    Paragraph(
                        f"&#8226; {line[2:]}",
                        styles["BodyText"]
                    )
                )
                continue

            if line.startswith("* "):
                story.append(
                    Paragraph(
                        f"&#8226; {line[2:]}",
                        styles["BodyText"]
                    )
                )
                continue

            # -------- Markdown formatting --------

            # **bold**
            line = re.sub(
                r"\*\*(.*?)\*\*",
                r"<b>\1</b>",
                line
            )

            # *italic*
            line = re.sub(
                r"\*(.*?)\*",
                r"<i>\1</i>",
                line
            )

            story.append(
                Paragraph(line, styles["BodyText"])
            )

        doc.build(story)

        update_dashboard("chat", "reports_generated")
        print(f"PDF saved to: {output_path}")
        
    except Exception as e:  
        print("Error occurred while saving text as PDF:", repr(e))
        traceback.print_exc()
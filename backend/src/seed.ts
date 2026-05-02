import bcrypt from "bcryptjs";
import prisma from "./lib/prisma";

async function seed() {
  console.log("Seeding database...");

  await prisma.documentShare.deleteMany();
  await prisma.document.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash("password123", 10);

  const alice = await prisma.user.create({
    data: { email: "alice@example.com", name: "Alice Johnson", password },
  });

  const bob = await prisma.user.create({
    data: { email: "bob@example.com", name: "Bob Smith", password },
  });

  const doc1 = await prisma.document.create({
    data: {
      title: "Project Kickoff Notes",
      content: JSON.stringify({
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Project Kickoff Notes" }] },
          { type: "paragraph", content: [{ type: "text", text: "Welcome to the project! Here are the key notes from our kickoff meeting." }] },
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Goals" }] },
          { type: "bulletList", content: [
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Ship v1 by end of quarter" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Onboard 3 enterprise customers" }] }] },
          ]},
        ],
      }),
      ownerId: alice.id,
    },
  });

  await prisma.document.create({
    data: {
      title: "Meeting Agenda",
      content: JSON.stringify({
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Weekly Sync Agenda" }] },
          { type: "paragraph", content: [{ type: "text", text: "Items to cover in today's meeting." }] },
          { type: "orderedList", content: [
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Status updates" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Blockers" }] }] },
            { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Next steps" }] }] },
          ]},
        ],
      }),
      ownerId: bob.id,
    },
  });

  // Share doc1 with Bob
  await prisma.documentShare.create({
    data: { documentId: doc1.id, userId: bob.id, permission: "edit" },
  });

  console.log("Seed complete!");
  console.log("Demo accounts:");
  console.log("  alice@example.com / password123");
  console.log("  bob@example.com / password123");
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

import { PrismaClient } from "@prisma/client";
import {
  SEED_SCHOOLS,
  buildSeedActivities,
  buildSeedAttendances,
  buildSeedBullyingReports,
  buildSeedCourses,
  buildSeedDailyLogs,
  buildSeedSystemRelease,
  buildSeedUsers,
} from "../constants/seed-data";
import { hashPassword } from "../server/security";

const prisma = new PrismaClient();

async function main() {
  console.log(
    "Seeding EduKoto (Nagari Koto Gadang & Guguak Tabek Sarojo, Kec. IV Koto)..."
  );

  for (const school of SEED_SCHOOLS) {
    await prisma.school.upsert({
      where: { id: school.id },
      update: {
        name: school.name,
        shortName: school.shortName,
        level: school.level,
        nagari: school.nagari,
        address: school.address,
        motto: school.motto,
        profileSummary: school.profileSummary || "",
        locationCoords: school.locationCoords ?? null,
        cutoffTime: school.cutoffTime,
        dismissalTime: school.dismissalTime,
      },
      create: {
        id: school.id,
        code: school.code,
        name: school.name,
        shortName: school.shortName,
        level: school.level,
        nagari: school.nagari,
        kecamatan: school.kecamatan,
        kabupaten: school.kabupaten,
        provinsi: school.provinsi,
        address: school.address,
        motto: school.motto,
        profileSummary: school.profileSummary || "",
        locationCoords: school.locationCoords ?? null,
        logoUrl: school.logoUrl ?? null,
        loginBgType: school.loginBgType ?? "DEFAULT",
        dashboardBgType: school.dashboardBgType ?? "DEFAULT",
        accentColor: school.accentColor,
        cutoffTime: school.cutoffTime,
        dismissalTime: school.dismissalTime,
      },
    });
  }

  const users = buildSeedUsers();
  for (const user of users) {
    const hashed = hashPassword(user.password ?? "edukoto123");
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        role: user.role,
        gender: user.gender,
        className: user.className ?? null,
        faceRegistered: user.faceRegistered,
        faceAngles: user.faceAngles ?? 0,
      },
      create: {
        id: user.id,
        schoolId: user.schoolId,
        role: user.role,
        name: user.name,
        identifier: user.identifier,
        password: hashed,
        gender: user.gender,
        className: user.className ?? null,
        faceRegistered: user.faceRegistered,
        faceEncoding: user.faceEncoding ?? null,
        faceAngles: user.faceAngles ?? 0,
      },
    });
  }

  const activities = buildSeedActivities();
  for (const act of activities) {
    await prisma.schoolActivity.upsert({
      where: { id: act.id },
      update: {},
      create: {
        id: act.id,
        schoolId: act.schoolId,
        category: act.category,
        title: act.title,
        description: act.description,
        eventDate: act.eventDate,
        location: act.location ?? null,
        photoUrl: act.photoUrl ?? null,
      },
    });
  }

  const attendances = buildSeedAttendances(users);
  for (const att of attendances) {
    await prisma.attendance.upsert({
      where: {
        studentId_date: {
          studentId: att.studentId,
          date: att.date,
        },
      },
      update: {},
      create: {
        id: att.id,
        schoolId: att.schoolId,
        studentId: att.studentId,
        date: att.date,
        checkInTime: att.checkInTime ?? null,
        checkInStatus: att.checkInStatus ?? null,
        lateSeconds: att.lateSeconds ?? 0,
        checkOutTime: att.checkOutTime ?? null,
        checkOutStatus: att.checkOutStatus,
        gateLabel: att.gateLabel,
        confidence: att.confidence,
        livenessPassed: att.livenessPassed,
      },
    });
  }

  const courses = buildSeedCourses(users);
  for (const course of courses) {
    await prisma.course.upsert({
      where: { id: course.id },
      update: {},
      create: {
        id: course.id,
        schoolId: course.schoolId,
        teacherId: course.teacherId,
        title: course.title,
        subject: course.subject,
        className: course.className,
        description: course.description,
      },
    });

    for (const mat of course.materials) {
      await prisma.material.upsert({
        where: { id: mat.id },
        update: {},
        create: {
          id: mat.id,
          courseId: course.id,
          title: mat.title,
          content: mat.content,
          videoUrl: mat.videoUrl ?? null,
          docUrl: mat.docUrl ?? null,
        },
      });
    }

    for (const asg of course.assignments) {
      await prisma.assignment.upsert({
        where: { id: asg.id },
        update: {},
        create: {
          id: asg.id,
          courseId: course.id,
          title: asg.title,
          description: asg.description,
          dueDate: asg.dueDate,
          maxScore: asg.maxScore,
        },
      });

      for (const sub of asg.submissions) {
        await prisma.submission.upsert({
          where: { id: sub.id },
          update: {},
          create: {
            id: sub.id,
            assignmentId: asg.id,
            studentId: sub.studentId,
            answerText: sub.answerText,
            attachmentUrl: sub.attachmentUrl ?? null,
            photoUrl: sub.photoUrl ?? null,
            score: sub.score ?? null,
            feedback: sub.feedback ?? null,
            gradedAt: sub.gradedAt ? new Date(sub.gradedAt) : null,
          },
        });
      }
    }
  }

  const dailyLogs = buildSeedDailyLogs(users);
  for (const log of dailyLogs) {
    await prisma.dailyLog.upsert({
      where: {
        studentId_date: {
          studentId: log.studentId,
          date: log.date,
        },
      },
      update: {},
      create: {
        id: log.id,
        schoolId: log.schoolId,
        studentId: log.studentId,
        date: log.date,
        attitude: log.attitude,
        teacherNote: log.teacherNote,
        authorName: log.authorName,
      },
    });
  }

  const reports = buildSeedBullyingReports(users);
  for (const rep of reports) {
    await prisma.bullyingReport.upsert({
      where: { trackingCode: rep.trackingCode },
      update: {},
      create: {
        id: rep.id,
        trackingCode: rep.trackingCode,
        schoolId: rep.schoolId,
        reporterId: rep.reporterId ?? null,
        isAnonymous: rep.isAnonymous,
        category: rep.category,
        location: rep.location,
        urgency: rep.urgency,
        chronology: rep.chronology,
        evidenceUrl: rep.evidenceUrl ?? null,
        status: rep.status,
        bkNotes: rep.bkNotes ?? null,
        publicReply: rep.publicReply ?? null,
      },
    });
  }

  const release = buildSeedSystemRelease();
  await prisma.systemRelease.upsert({
    where: { version: release.version },
    update: {},
    create: {
      version: release.version,
      channel: release.channel,
      releaseNotes: release.releaseNotes,
      forceUpdate: release.forceUpdate,
      publishedBy: release.publishedBy,
    },
  });

  console.log(
    `Seed completed for ${SEED_SCHOOLS.length} priority schools in Nagari Koto Gadang & Guguak Tabek Sarojo.`
  );
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

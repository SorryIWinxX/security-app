// Cases for `semgrep --test`: `ruleid` must be found and `ok` must not. This file never runs.

async function queries(db, builder, id, column) {
  // ruleid: typeorm-query-with-interpolation
  await db.query(`SELECT * FROM users WHERE id = '${id}'`);
  // ruleid: typeorm-query-with-interpolation
  await db.query('SELECT * FROM users WHERE id = ' + id);
  // ruleid: typeorm-query-with-interpolation
  builder.where(`user.id = ${id}`);
  // ruleid: typeorm-query-with-interpolation
  builder.orderBy(`user.${column}`);
  const sql = `SELECT * FROM users WHERE id = '${id}'`;
  // ruleid: typeorm-query-with-interpolation
  await db.query(sql);
  // ok: typeorm-query-with-interpolation
  await db.query('SELECT * FROM users WHERE id = ?', [id]);
  // ok: typeorm-query-with-interpolation
  await db.query(`SELECT * FROM users WHERE id = ?`, [id]);
  // ok: typeorm-query-with-interpolation
  builder.where('user.id = :id', { id });
}

class OwnersController {
  // ruleid: nest-owner-id-from-request
  list(@Param('companyId') companyId: string) {}
  // ruleid: nest-owner-id-from-request
  mine(@Headers('X-Recruiter-Id'.toLowerCase()) a: string, @Query("candidateId") b: string) {}
  // ruleid: nest-owner-id-from-request
  old(@Headers('x-recruiter-id') id: string) {}
  // ok: nest-owner-id-from-request
  one(@Param('id') id: string, @CurrentCompanyId() companyId: string) {}
}

class PublicController {
  @Public()
  @Post('contact')
  // ruleid: nest-public-write-without-limit
  contact(@Body() body: ContactDto) {
    return body;
  }

  @Public()
  @Post('login')
  @UseFilters(TooManyAttemptsFilter)
  // ok: nest-public-write-without-limit
  login(@Body() body: LoginDto) {
    return body;
  }

  @Public()
  @Get('jobs')
  // ok: nest-public-write-without-limit
  jobs() {
    return [];
  }
}

// ruleid: typeorm-synchronize-enabled
const unsafe = { type: 'mysql', synchronize: true };
// ok: typeorm-synchronize-enabled
const safe = { type: 'mysql', migrationsRun: true };

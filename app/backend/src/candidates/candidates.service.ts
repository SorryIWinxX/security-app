import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, Like } from 'typeorm';
import { checkAdd, checkPresent } from '../applications/application-rules';
import { Application } from '../applications/application.entity';
import { Opening } from '../openings/opening.entity';
import { withLockedCandidate } from './candidate-lock';
import { Candidate } from './candidate.entity';
import type { CandidateProfile } from './candidates.dto';

@Injectable()
export class CandidatesService {
  constructor(private readonly dataSource: DataSource) {}

  search(text = ''): Promise<Candidate[]> {
    const pattern = Like(`%${text.replace(/[\\%_]/g, '\\$&')}%`);
    return this.dataSource.manager.find(Candidate, {
      where: [{ name: pattern }, { role: pattern }, { summary: pattern }],
      order: { name: 'ASC' },
    });
  }

  /**
   * Everything the profile needs, with the answer for each opening and application already
   * decided, so the recruiter sees it before trying.
   *
   * @param id Candidate.
   * @returns Candidate, their applications and every opening.
   *
   * @author Daniel Fernando La Rotta Peña
   * @version 2026-12-25
   * @since 1.0.0
   */
  async profile(id: string): Promise<CandidateProfile> {
    const { manager } = this.dataSource;
    const [candidate, applications, openings] = await Promise.all([
      manager.findOneBy(Candidate, { id }),
      manager.find(Application, {
        where: { candidateId: id },
        relations: { opening: { client: true }, updatedBy: true },
        order: { createdAt: 'DESC', id: 'ASC' },
      }),
      manager.find(Opening, {
        relations: { client: true },
        order: { client: { name: 'ASC' }, title: 'ASC' },
      }),
    ]);
    if (candidate === null) throw new NotFoundException('No encontramos a esa persona.');
    return {
      candidate,
      applications: applications.map((application) => ({
        ...application,
        presentBlock: checkPresent(candidate, application, applications),
      })),
      openings: openings.map((opening) => ({
        ...opening,
        addBlock: checkAdd(candidate, opening, applications),
      })),
    };
  }

  updateSummary(id: string, summary: string): Promise<Candidate> {
    return withLockedCandidate(this.dataSource, id, (manager, candidate) =>
      manager.save(Candidate, { ...candidate, summary }),
    );
  }
}

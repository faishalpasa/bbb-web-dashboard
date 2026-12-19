import { useTitle } from '@/hooks/useTitle';

import { useParams } from '@tanstack/react-router';
import { PageContent } from './_components/page-content';
import { PageContextProvider } from './_context';

export const PageMemberDetail = () => {
    useTitle('Detail member');
    const { memberId } = useParams({ strict: false });

    return (
        <PageContextProvider key={memberId}>
            <PageContent />
        </PageContextProvider>
    );
};
